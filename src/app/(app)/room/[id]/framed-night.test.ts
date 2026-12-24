// The "same screen" test (CEO seat brief, claude/framed-ux-brief-v1.md, check 1): at night a
// guest's phone and a murderer's phone in the same game must have the same layout, element
// count, sizes and colours. Only the words under your thumb may differ. This renders both and
// compares them with the text taken out. Any other difference fails the build.

import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { applyPrivate, applyWrite } from "@/engine/apply";
import { LOBBY, applyRoomAction } from "@/engine/room";
import { seededRng } from "@/engine/rng";
import type { GameContext, Player, PrivateMap, RoomSnapshot } from "@/engine/types";
import type { MurderMine, MurderPublic } from "@/games/murder/shape";
import "@/games/index";
import { NightScreen, nightOptions } from "./framed-night";
import { themeOf } from "@/games/murder/themes";

const ids = ["mum", "dad", "kid", "nan", "teen", "gran", "uncle", "aunt"];
const players: Player[] = ids.map((id, i) => ({ id, name: id, ageBand: "16+", role: i === 0 ? "owner" : "member" }));
// Every avatar looks the same here, so the comparison sees roles, not people.
const people = new Map(ids.map((id) => [id, { id, name: "Name", colour: "#f4c542" }]));

function deal(options: Record<string, unknown>) {
  let room: RoomSnapshot = { id: "r", version: 0, hostId: "mum", status: "open", currentGame: null, phase: LOBBY, phaseEndsAt: null, state: {}, members: players.map((p) => ({ id: p.id, connected: true })) };
  let priv: PrivateMap = {};
  const rng = seededRng(5);
  const act = (actorId: string, type: string, payload?: Record<string, unknown>) => {
    const ctx: GameContext = { room, players, private: priv, now: "2026-12-24T22:00:00.000Z", rng };
    const r = applyRoomAction(ctx, { type, actorId, payload });
    if (r.ok && !r.noop) {
      room = applyWrite(room, r.write);
      priv = applyPrivate(priv, r.write);
    }
    return r;
  };
  act("mum", "start_game", { gameId: "murder", options });
  for (const id of ids) act(id, "got_it");
  const s = () => room.state as unknown as MurderPublic;
  const mine = (id: string) => priv[id] as unknown as MurderMine;
  return { act, s, mine };
}

/** The markup with every word, label and name taken out. */
function shape(html: string) {
  return html
    .replace(/>[^<]*</g, "><")
    .replace(/ aria-label="[^"]*"/g, "")
    .replace(/ alt="[^"]*"/g, "");
}

/** Compare two shapes and, if they differ, say where in a short message. */
function same(a: string, b: string) {
  if (a === b) return;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  throw new Error(`screens differ at ${i}:\n guest:    ...${a.slice(Math.max(0, i - 160), i + 120)}\n murderer: ...${b.slice(Math.max(0, i - 160), i + 120)}`);
}

const render = (s: MurderPublic, mine: MurderMine, me: string) =>
  renderToStaticMarkup(createElement(NightScreen, { s, mine, me, hostId: "nobody", people, go: async () => null, busy: false }));

describe("Framed night: the same screen from across the table", () => {
  for (const cards of [
    { kill: true, silence: true, blackmail: false, guard: true },
    { kill: true, silence: true, blackmail: true, guard: false },
    { kill: true, silence: false, blackmail: false, guard: false },
  ]) {
    it(`guest and murderer screens match with the words taken out (${Object.entries(cards).filter(([, v]) => v).map(([k]) => k).join(", ")})`, () => {
      const g = deal({ murderers: 2, targets: 2, cards: { ...cards, pardon: false, showdown: false } });
      const murderer = ids.find((id) => g.mine(id).role === "murderer")!;
      const guest = ids.find((id) => g.mine(id).role === "guest")!;
      const a = shape(render(g.s(), g.mine(guest), guest));
      const b = shape(render(g.s(), g.mine(murderer), murderer));
      same(a, b);
      // And again once each has made a pick.
      const victim = ids.find((id) => g.mine(id).role === "guest" && id !== guest && !(g.mine(murderer).targets ?? []).includes(id))!;
      expect(victim).toBeTruthy();
      // Both pick the same player, so the same card is lit (which card is lit says nothing about a role).
      g.act(guest, "night_pick", { day: 1, action: "suspect", player: victim });
      g.act(murderer, "night_pick", { day: 1, action: cards.kill ? "kill" : "nothing", player: cards.kill ? victim : null });
      const a2 = shape(render(g.s(), g.mine(guest), guest));
      const b2 = shape(render(g.s(), g.mine(murderer), murderer));
      same(a2, b2);
      // Pressing ready looks the same too.
      g.act(guest, "ready", { day: 1 });
      g.act(murderer, "ready", { day: 1 });
      same(shape(render(g.s(), g.mine(guest), guest)), shape(render(g.s(), g.mine(murderer), murderer)));
    });
  }

  it("gives guests and murderers the same number of night buttons for every mix of cards", () => {
    const g = deal({ murderers: 2, targets: 2 });
    const base = g.s();
    for (let mask = 0; mask < 16; mask++) {
      const cards = { ...base.settings.cards, kill: !!(mask & 1), silence: !!(mask & 2), blackmail: !!(mask & 4), guard: !!(mask & 8) };
      const s = { ...base, settings: { ...base.settings, cards } };
      const w = themeOf("manor");
      expect(nightOptions(s, true, w).length, JSON.stringify(cards)).toBe(nightOptions(s, false, w).length);
    }
  });

  it("fails if a murderer's screen grows an extra button (the test can catch a difference)", () => {
    const g = deal({ murderers: 2, targets: 2 });
    const murderer = ids.find((id) => g.mine(id).role === "murderer")!;
    const guest = ids.find((id) => g.mine(id).role === "guest")!;
    const a = shape(render(g.s(), g.mine(guest), guest));
    const b = shape(render(g.s(), g.mine(murderer), murderer)).replace("<button", '<button type="button"></button><button');
    expect(b).not.toBe(a);
  });
});

import { describe, expect, it } from "vitest";
import { applyPrivate, applyWrite } from "@/engine/apply";
import { LOBBY, RESULTS, applyRoomAction } from "@/engine/room";
import { seededRng } from "@/engine/rng";
import type { Player, PrivateMap, RoomSnapshot } from "@/engine/types";
import { awardsOf, balanceLabel, balanceOf, checkSettings, defaultSettings, flipOrder, lineWords, pickLies, settingChips, type MurderMine, type MurderPublic, type Whisper } from "./shape";
import { THEMES, type ThemeKey } from "./themes";
import "../index";

const names = ["mum", "dad", "kid", "nan", "teen", "gran", "uncle", "aunt"];
function table(n: number, options: Record<string, unknown>) {
  const players: Player[] = names.slice(0, n).map((id, i) => ({ id, name: id, ageBand: "16+", role: i === 0 ? "owner" : "member" }));
  let room: RoomSnapshot = { id: "r", version: 0, hostId: "mum", status: "open", currentGame: null, phase: LOBBY, phaseEndsAt: null, state: {}, members: players.map((p) => ({ id: p.id, connected: true })) };
  let priv: PrivateMap = {};
  const rng = seededRng(3);
  const t = {
    clock: Date.parse("2026-12-25T10:00:00.000Z"),
    act(actorId: string, type: string, payload?: Record<string, unknown>) {
      const r = applyRoomAction({ room, players, private: priv, now: new Date(t.clock).toISOString(), rng }, { type, actorId, payload });
      if (r.ok && !r.noop) {
        room = applyWrite(room, r.write);
        priv = applyPrivate(priv, r.write);
      }
      return r;
    },
    get room() { return room; },
    get s() { return room.state as unknown as MurderPublic; },
    me: (id: string) => priv[id] as unknown as MurderMine,
    get bads() { return t.s.team.filter((id) => t.me(id).role === "murderer"); },
    get targets() { return t.me(t.bads[0]).targets ?? []; },
    get plain() { return t.s.alive.filter((id) => !t.bads.includes(id) && !t.targets.includes(id)); },
    night(pick: Record<string, unknown>) {
      for (const id of t.s.alive.filter((x) => t.bads.includes(x))) t.act(id, "night_pick", { day: t.s.day, ...pick });
      t.clock += 60_000;
      const day = t.s.day;
      for (const id of [...t.s.alive]) if (room.phase === "night") t.act(id, "ready", { day, phase: "night" });
    },
    voteOut(who: string) {
      t.act("mum", "next", { day: t.s.day });
      const day = t.s.day;
      for (const id of [...t.s.alive]) {
        const must = t.me(id).mustVote;
        t.act(id, "vote", { day, player: must && t.s.alive.includes(must) ? must : id === who ? t.s.alive.find((x) => x !== id) : who });
      }
    },
  };
  t.act("mum", "start_game", { gameId: "murder", options });
  return t;
}
const plainCards = { kill: true, silence: true, blackmail: true, pardon: false, showdown: false, guard: false };

describe("Framed: a night that ends the game", () => {
  it("any phone can move on to the end once the morning news has played, and not before", () => {
    const t = table(5, { murderers: 1, targets: 1, killsEach: 3, cards: plainCards });
    for (const id of t.s.team) t.act(id, "got_it");
    t.night({ action: "kill", player: t.plain[0] }); // 4 left
    t.voteOut(t.plain[0]); // 3 left: murderer, target, one guest
    t.act("mum", "next", { day: 1 });
    t.night({ action: "kill", player: t.plain[0] }); // 2 left: the guests win at night
    expect(t.s.winner).toBe("guests");
    const someone = t.s.team[1];
    expect(t.act(someone, "move_on", { day: 2 })).toMatchObject({ ok: false, reason: "too_soon" });
    t.clock += 5000;
    expect(t.act(someone, "move_on", { day: 2 }).ok).toBe(true);
    expect(t.room.phase).toBe(RESULTS);
  });
});

describe("Framed: How to play comes before the deal", () => {
  it("deals nothing until the host says so, and wipes the last game's roles", () => {
    const t = table(6, {});
    expect(t.bads.length).toBe(1);
    t.act("mum", "end_game");
    t.act("mum", "start_game", { gameId: "murder", options: { howTo: true } });
    expect(t.room.phase).toBe("howto");
    for (const id of t.s.team) expect(t.me(id)).toEqual({});
    expect(t.act("dad", "deal")).toMatchObject({ ok: false, reason: "host_only" });
    expect(t.act("mum", "deal").ok).toBe(true);
    expect(t.room.phase).toBe("roles");
    expect(t.bads.length).toBe(1);
    expect(t.targets.length).toBe(1);
    // A second tap does not deal again.
    const before = t.bads;
    expect(t.act("mum", "deal")).toMatchObject({ ok: true, noop: true });
    expect(t.bads).toEqual(before);
  });
});

describe("Framed: set-up", () => {
  it("a family's first game is Kill and Silence only, with no guest card, at any size", () => {
    for (let n = 5; n <= 12; n++) {
      const s = defaultSettings(n, true);
      expect(s.cards).toMatchObject({ kill: true, silence: true, blackmail: false, pardon: false, showdown: false });
      expect(checkSettings(n, s).ok).toBe(true);
      expect(checkSettings(n, defaultSettings(n)).ok).toBe(true);
    }
  });
  it("shows the brief's chips for a table of six, in every theme", () => {
    const chips = (theme: ThemeKey) => settingChips({ ...defaultSettings(6), theme });
    expect(chips("manor")).toEqual(["1 Murderer", "Frames 1", "1 murder", "Silence", "Guarding"]);
    expect(chips("wizards")).toEqual(["1 Dark wizard", "Frames 1", "1 stone spell", "Hush spell", "Protect"]);
    expect(chips("fbi")).toEqual(["1 Mole", "Frames 1", "1 suspension", "Radio silence", "Cover"]);
    expect(chips("warriors")).toEqual(["1 Turncoat", "Frames 1", "1 capture", "Vow of silence", "Defend"]);
  });
  it("tilts the seesaw the way the simulation did", () => {
    const base = (murderers: number, targets: number) => ({ ...defaultSettings(6), murderers, targets });
    const win = (n: number, m: number, k: number) => 1 / (1 + Math.exp(-balanceOf(n, base(m, k))));
    // Simulated for patient murderers, 22 Nov.
    expect(Math.abs(win(6, 1, 1) - 0.62)).toBeLessThan(0.04);
    expect(Math.abs(win(8, 2, 2) - 0.52)).toBeLessThan(0.04);
    expect(Math.abs(win(9, 2, 2) - 0.41)).toBeLessThan(0.04);
    expect(Math.abs(win(12, 3, 3) - 0.24)).toBeLessThan(0.04);
    expect(balanceLabel(balanceOf(9, base(1, 4)), "manor")).toBe("Very hard for the Murderers");
    expect(balanceLabel(balanceOf(6, defaultSettings(6)), "manor")).toBe("Fair fight");
    expect(balanceLabel(balanceOf(8, defaultSettings(8)), "wizards")).toBe("Fair fight");
    expect(balanceLabel(balanceOf(5, base(2, 1)), "wizards")).toBe("Very hard for the Apprentices");
    expect(checkSettings(6, base(1, 5))).toEqual({ ok: false, reason: "Too many to frame for 6 players" });
  });
});

describe("Framed: the end", () => {
  /** Night 1 silence, day 1 an innocent goes, night 2 blackmail, day 2 the murderer goes. */
  function played() {
    const t = table(7, { murderers: 1, targets: 1, cards: plainCards });
    for (const id of t.s.team) t.act(id, "got_it");
    const [m] = t.bads;
    const [a, b, c] = t.plain;
    t.act(m, "whisper", { day: 1, to: a, line: 7 });
    t.act(m, "whisper", { day: 1, to: a, line: 8 });
    t.act(m, "whisper", { day: 1, to: b, line: 0 });
    t.act(a, "whisper", { day: 1, to: b, line: 9 });
    t.night({ action: "silence", player: a });
    expect(t.s.endReveal).toBeNull();
    expect(JSON.stringify(t.s)).not.toContain("deeds");
    t.voteOut(c);
    t.act("mum", "next", { day: 1 });
    t.night({ action: "blackmail", player: a, voteFor: m });
    t.voteOut(m);
    return { t, m, a, b, c };
  }
  it("keeps every night secret until someone has won, then tells the whole story", () => {
    const { t, m, a, b } = played();
    expect(t.s.winner).toBe("guests");
    const end = t.s.endReveal!;
    expect(end.nights).toEqual([
      { day: 1, action: "silence", player: a, voteFor: null, guarded: false },
      { day: 2, action: "blackmail", player: a, voteFor: m, guarded: false },
    ]);
    // Two of the murderer's lines, the best lies first; a guest's message never appears.
    expect(end.lies!.map((l) => [l.from, l.to, lineWords(l.line, "manor", "")])).toEqual([
      [m, a, "I'm a Guest. Honest."],
      [m, b, "I trust you."],
    ]);
  });
  it("guests' phones never hold what the murderers did", () => {
    const t = table(6, { murderers: 1, targets: 1, cards: plainCards });
    for (const id of t.s.team) t.act(id, "got_it");
    t.night({ action: "silence", player: t.plain[0] });
    for (const id of t.s.team) expect("deeds" in t.me(id)).toBe(t.bads.includes(id));
  });
  it("gives awards, and a forced vote does not count as a sharp eye", () => {
    const { t, m, a, c } = played();
    const awards = Object.fromEntries(awardsOf(t.s).map((x) => [x.key, x]));
    expect(awards.liar.ids).toEqual([m]);
    expect(awards.framed.ids).toEqual([c]);
    expect(awards.eye.ids).not.toContain(a);
    expect(awards.eye.ids).not.toContain(m);
    expect(awards.eye.ids.length).toBeGreaterThan(0);
    // Nobody guessed as a Ghost, so there is no Best ghost with 0 points.
    expect(awards.ghost).toBeUndefined();
  });
  it("turns the murderers' cards over last", () => {
    const { t, m } = played();
    const order = flipOrder(t.s);
    expect(order[order.length - 1]).toBe(m);
    expect([...order].sort()).toEqual([...t.s.team].sort());
  });
  it("says the lines in the theme's words", () => {
    expect(lineWords(7, "wizards", "")).toBe("I'm an Apprentice. Honest.");
    expect(lineWords(2, "fbi", "Ben")).toBe("I think it's Ben.");
  });
  it("shows at most two lines a night", () => {
    const w = (day: number, line: number): Whisper => ({ day, from: "x", to: "y", line, about: null });
    expect(pickLies([w(1, 8), w(1, 0), w(1, 7), w(2, 5)]).map((l) => [l.day, l.line])).toEqual([[1, 7], [1, 0], [2, 5]]);
  });
  it("has replay words for every theme, in the house style", () => {
    for (const w of Object.values(THEMES)) {
      const all = [w.setting, w.did.kill("Ben"), w.did.silence("Ben"), w.did.blackmail("Ben", "Ava")].join(" ");
      expect(all).not.toMatch(/[\u2013\u2014]/);
      expect(all).toContain("Ben");
    }
  });
});

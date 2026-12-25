"use client";

// Framed: the role card and the night screen (CEO seat brief, claude/framed-ux-brief-v1.md,
// stage 1). The bar: at night every phone looks alike from across the table. Same
// layout, same colours, same number of buttons on a guest's and a murderer's phone;
// only small type under your own thumb differs. A test renders both and compares them
// with the words taken out (framed-night.test.tsx).

import { useEffect, useRef, useState } from "react";
import { MAX_MESSAGES_PER_NIGHT, QUICK_LINES, lineWords, type MurderMine, type MurderPublic, type NightPick, type Whisper } from "@/games/murder/shape";
import { cap, themeOf, type ThemeKey, type ThemeWords } from "@/games/murder/themes";
import { Avatar, type Person } from "./mr-white-play";

const PAPER = "#FFF1CF";
const INK = "#111111";
const NIGHT_CARD = "#1C1C1C";
const YELLOW = "#FFD23F";
const BLUE = "#2F6BFF";

type Go = (type: string, payload?: Record<string, unknown>) => Promise<{ ok?: boolean; reason?: string } | null | unknown>;

export const buzz = (ms: number | number[]) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not every phone can */
  }
};

/** The night choices. Guests and murderers get the same number of buttons; the shorter row
 * is padded with choices that do nothing, so the shape of the row never gives a role away. */
type OptKey = NightPick["action"];
export function nightOptions(s: MurderPublic, murderer: boolean, w: ThemeWords): { key: OptKey; label: string }[] {
  const m: { key: OptKey; label: string }[] = [];
  if (s.settings.cards.kill) m.push({ key: "kill", label: w.kill });
  if (s.settings.cards.silence) m.push({ key: "silence", label: w.silence });
  if (s.settings.cards.blackmail) m.push({ key: "blackmail", label: w.blackmail });
  m.push({ key: "nothing", label: "Lie low" });
  const g: { key: OptKey; label: string }[] = [{ key: "suspect", label: "Suspect" }];
  g.push(s.settings.cards.guard ? { key: "guard", label: w.guard } : { key: "watch", label: "Watch" });
  for (const extra of [{ key: "trust", label: "Trust" } as const, { key: "watch", label: "Watch" } as const, { key: "doubt", label: "Doubt" } as const]) {
    if (g.length < m.length && !g.some((x) => x.key === extra.key)) g.push(extra);
  }
  while (m.length < g.length) m.push({ key: "nothing", label: "Watch" });
  return murderer ? m : g;
}

const verb: Record<string, string> = { suspect: "suspect", guard: "guard", watch: "watch", trust: "trust", doubt: "doubt" };

function describePick(p: NightPick | null | undefined, w: ThemeWords, name: (id: string) => string, labelOf: (k: string) => string) {
  if (!p) return "Your pick: none yet.";
  if (p.action === "nothing") return "Your pick: lie low tonight.";
  if (p.action === "blackmail") return `Your pick: ${labelOf("blackmail").toLowerCase()} ${name(p.player ?? "")}, who votes ${name(p.voteFor ?? "")}.`;
  const v = verb[p.action] ?? labelOf(p.action).toLowerCase();
  return `Your pick: ${v} ${name(p.player ?? "")}.`;
}

/** Refusals are said under your thumb, in the theme's words, so the grid never greys out. */
function refusal(reason: string | undefined, w: ThemeWords): string {
  switch (reason) {
    case "cannot_kill_target":
      return `You can't ${w.kill.toLowerCase()} your target.`;
    case "cannot_kill_partner":
      return `You can't ${w.kill.toLowerCase()} your partner.`;
    case "cannot_pick_self":
      return "You can't pick yourself for that.";
    case "no_kills_left":
      return `No ${w.kill.toLowerCase()} left.`;
    case "bad_choice":
      return "That pick doesn't work. Try another.";
    default:
      return reason ? "That didn't go through. Try again." : "";
  }
}

/** Your secret role. Hold to peek; let go and it turns face down. The same card sits in the
 * corner of every screen on every phone, so checking it is never a tell. */
export function RoleCard({ mine, s, people, me, variant }: { mine: MurderMine | null; s: MurderPublic; people: Map<string, Person>; me: string; variant: "big" | "corner" }) {
  const [open, setOpen] = useState(false);
  const w = themeOf(s.settings.theme);
  const holding = useRef(false);
  const show = (on: boolean) => {
    if (holding.current === on) return;
    holding.current = on;
    setOpen(on);
    if (on) buzz(12);
  };
  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      show(true);
    },
    onPointerUp: () => show(false),
    onPointerLeave: () => show(false),
    onPointerCancel: () => show(false),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        show(true);
      }
    },
    onKeyUp: () => show(false),
    onBlur: () => show(false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
  const face = <CardFace mine={mine} s={s} people={people} me={me} w={w} />;
  if (variant === "corner") {
    return (
      <>
        <button type="button" aria-label="Hold to peek at your role" {...handlers} className="flex shrink-0 select-none flex-col items-center gap-1 bg-transparent p-0" style={{ color: "inherit", touchAction: "none" }}>
          <CardBack small />
          <span className="text-[13px] font-extrabold">My role</span>
        </button>
        {open && (
          <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6" aria-live="polite">
            <div className="framed-flip-in w-full max-w-[320px]">{face}</div>
          </div>
        )}
      </>
    );
  }
  return (
    <button type="button" aria-label="Hold to peek at your role" {...handlers} className="relative mx-auto block w-full max-w-[320px] select-none bg-transparent p-0 text-left" style={{ perspective: 900, touchAction: "none", color: "inherit" }}>
      <div className="framed-card" data-open={open ? "true" : "false"}>
        <div className="framed-card-back">
          <div className="flex h-full flex-col items-center justify-center gap-4 rounded-[6px] border-4 border-ink shadow-[6px_6px_0_#111]" style={{ background: YELLOW }}>
            <CardBack />
            <span className="font-display text-2xl text-ink">Hold to peek</span>
          </div>
        </div>
        <div className="framed-card-front">{face}</div>
      </div>
    </button>
  );
}

function CardBack({ small = false }: { small?: boolean }) {
  const wd = small ? 44 : 120;
  const ht = small ? 58 : 160;
  return (
    <span aria-hidden className="flex items-center justify-center rounded-[6px] border-[3px]" style={{ width: wd, height: ht, background: YELLOW, borderColor: "currentColor" }}>
      <svg width={small ? 18 : 48} height={small ? 26 : 70} viewBox="0 0 18 26">
        <path d="M3 7 C3 1 15 1 15 7 C15 12 9 12 9 17 M9 22 V23" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function CardFace({ mine, s, people, me, w }: { mine: MurderMine | null; s: MurderPublic; people: Map<string, Person>; me: string; w: ThemeWords }) {
  const name = (id: string) => (id === me ? "You" : people.get(id)?.name ?? "Someone");
  const murderer = mine?.role === "murderer";
  const partners = mine?.partners ?? [];
  const targets = mine?.targets ?? [];
  return (
    <div className="flex min-h-[380px] flex-col gap-3 rounded-[6px] border-4 border-ink px-5 py-5 text-ink shadow-[6px_6px_0_#111]" style={{ background: PAPER }}>
      <span className="self-start rounded-[4px] border-[3px] border-ink px-2 py-0.5 text-xs font-extrabold tracking-widest" style={{ transform: "rotate(-3deg)", color: murderer ? w.badColour : INK }}>
        TOP SECRET
      </span>
      {murderer ? (
        <>
          <span className="font-display text-[34px] leading-none" style={{ color: w.badColour }}>
            {s.settings.murderers === 1 ? `You're the ${cap(w.bad)}` : `You're a ${cap(w.bad)}`}
          </span>
          {partners.length > 0 ? (
            <span className="flex flex-wrap items-center gap-2 text-lg font-bold">
              Your partner:
              {partners.map((id) => (
                <span key={id} className="flex items-center gap-1">
                  <Avatar p={people.get(id)} size="h-8 w-8 text-sm" />
                  {name(id)}
                </span>
              ))}
            </span>
          ) : (
            <span className="text-lg font-bold">You&apos;re on your own tonight.</span>
          )}
          <span className="flex flex-wrap items-center gap-2 text-lg font-bold">
            Frame:
            {targets.map((id) => (
              <span key={id} className="flex items-center gap-1">
                <Avatar p={people.get(id)} size="h-8 w-8 text-sm" />
                {name(id)}
              </span>
            ))}
          </span>
          <span className="text-base">Get {targets.length === 1 ? "them" : "every one"} voted out. You can&apos;t {w.kill.toLowerCase()} them.</span>
        </>
      ) : (
        <>
          <span className="font-display text-[34px] leading-none">You&apos;re a {cap(w.good)}</span>
          <span className="text-lg font-bold">
            Find the {s.settings.murderers === 1 ? cap(w.bad) : cap(w.bads)} before they frame someone.
          </span>
          <span className="text-base">Don&apos;t get framed yourself.</span>
          {mine?.mustVote && s.alive.includes(mine.mustVote) && (
            <span className="rounded-[6px] px-3 py-2 font-bold text-white" style={{ background: w.badColour }}>
              {w.forced} Today you vote for {name(mine.mustVote)}.
            </span>
          )}
        </>
      )}
    </div>
  );
}

/** A sheet over the screen, for messages and the blackmail second step. Same look on every phone. */
function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60" role="dialog" aria-label={title}>
      <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-[10px] border-4 px-4 pb-6 pt-4" style={{ background: INK, borderColor: PAPER, color: PAPER }}>
        <div className="mb-3 flex items-center justify-between">
          <span className="font-display text-2xl">{title}</span>
          <button type="button" onClick={onClose} className="h-11 rounded-[6px] border-[3px] px-3 font-extrabold" style={{ borderColor: PAPER, background: NIGHT_CARD, color: PAPER }}>
            Done
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function NightGrid({ ids, people, me, mine, s, onPick, picked }: { ids: string[]; people: Map<string, Person>; me: string; mine: MurderMine | null; s: MurderPublic; onPick: (id: string) => void; picked: string | null }) {
  const partnerPick = (id: string) =>
    Object.entries(mine?.partnerPicks ?? {})
      .filter(([pid, p]) => s.alive.includes(pid) && p?.player === id)
      .map(([pid]) => pid);
  return (
    <div className="grid grid-cols-2 gap-3">
      {ids.map((id) => {
        const p = people.get(id);
        const mineHere = picked === id;
        const partners = partnerPick(id);
        return (
          <button
            key={id}
            type="button"
            aria-pressed={mineHere}
            onClick={() => onPick(id)}
            className="relative flex h-[118px] flex-col items-center justify-end gap-1 pb-2 rounded-[6px] border-4 shadow-[4px_4px_0_#000]"
            style={{ background: NIGHT_CARD, borderColor: PAPER, outline: mineHere ? `5px solid ${BLUE}` : "0px solid transparent", outlineOffset: 3 }}
          >
            <Avatar p={p} size="h-12 w-12 text-xl" />
            <span className="font-display text-[21px]" style={{ color: PAPER }}>
              {id === me ? "You" : p?.name ?? "Someone"}
            </span>
            <span aria-hidden className="absolute -bottom-3 -right-3" style={{ visibility: mineHere ? "visible" : "hidden" }}>
              <svg width="30" height="30" viewBox="0 0 30 30">
                <circle cx="15" cy="15" r="13" fill={BLUE} stroke={PAPER} strokeWidth="3" />
                <path d="M9 15.5 L13.5 20 L21.5 10.5" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="absolute left-2 top-2 flex items-center gap-1 rounded-[6px] py-0.5 pl-0.5 pr-1.5" style={{ background: PAPER, visibility: mineHere ? "visible" : "hidden" }}>
              <Avatar p={people.get(me)} size="h-5 w-5 text-[10px]" />
              <span className="text-[13px] font-extrabold text-ink">You</span>
            </span>
            <span className="absolute right-2 top-2 flex max-w-[48%] items-center gap-1 overflow-hidden rounded-[6px] py-0.5 pl-0.5 pr-1.5" style={{ background: PAPER, visibility: partners.length ? "visible" : "hidden" }}>
              <Avatar p={people.get(partners[0] ?? me)} size="h-5 w-5 text-[10px]" />
              <span className="truncate text-[13px] font-extrabold text-ink">{partners.length ? people.get(partners[0])?.name ?? "Partner" : "You"}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

const lineText = (wh: Whisper, name: (id: string) => string, theme: ThemeKey) => lineWords(wh.line, theme, wh.about ? name(wh.about) : "someone");

function MessageSheet({ s, mine, me, people, name, go, onClose }: { s: MurderPublic; mine: MurderMine | null; me: string; people: Map<string, Person>; name: (id: string) => string; go: Go; onClose: () => void }) {
  const [to, setTo] = useState<string | null>(null);
  const [line, setLine] = useState<number | null>(null);
  const [about, setAbout] = useState<string | null>(null);
  const [sentNote, setSentNote] = useState<string | null>(null);
  const sentTonight = (mine?.sent ?? []).filter((x) => x.day === s.day).length;
  const needsAbout = line !== null && QUICK_LINES[line].about;
  const ready = to && line !== null && (!needsAbout || about);
  const tile = (on: boolean) => ({ background: on ? YELLOW : NIGHT_CARD, color: on ? INK : PAPER, borderColor: PAPER });
  async function send() {
    if (!ready) return;
    const text = lineText({ day: s.day, from: me, to: to!, line: line!, about: needsAbout ? about : null }, name, s.settings.theme);
    const out = (await go("whisper", { day: s.day, to, line, about: needsAbout ? about : null })) as { ok?: boolean } | null;
    if (!out || out.ok !== false) setSentNote(`Sent to ${name(to!)}: "${text}"`);
    setLine(null);
    setAbout(null);
    setTo(null);
  }
  return (
    <Sheet title="Send a message" onClose={onClose}>
      <p className="mb-2 text-sm font-bold">
        {sentTonight} of {MAX_MESSAGES_PER_NIGHT} sent tonight. Only they will see it.
      </p>
      {sentNote && <p className="mb-2 font-bold">{sentNote}</p>}
      <span className="mb-1 block font-extrabold">To</span>
      <div className="grid grid-cols-3 gap-2">
        {s.alive
          .filter((x) => x !== me)
          .map((id) => (
            <button key={id} type="button" aria-pressed={to === id} onClick={() => setTo(id)} className="flex h-16 flex-col items-center justify-center rounded-[6px] border-[3px] text-sm font-extrabold" style={tile(to === id)}>
              <Avatar p={people.get(id)} size="h-7 w-7 text-xs" />
              {people.get(id)?.name}
            </button>
          ))}
      </div>
      {to && (
        <div className="mt-3 flex flex-col gap-2">
          {QUICK_LINES.map((l, i) => (
            <button key={i} type="button" aria-pressed={line === i} onClick={() => (setLine(i), setAbout(null))} className="min-h-12 rounded-[6px] border-[3px] px-3 text-left font-bold" style={tile(line === i)}>
              {lineWords(i, s.settings.theme, "...")}
            </button>
          ))}
        </div>
      )}
      {needsAbout && (
        <>
          <span className="mb-1 mt-3 block font-extrabold">Who is it about?</span>
          <div className="grid grid-cols-3 gap-2">
            {s.alive.map((id) => (
              <button key={id} type="button" aria-pressed={about === id} onClick={() => setAbout(id)} className="flex h-16 flex-col items-center justify-center rounded-[6px] border-[3px] text-sm font-extrabold" style={tile(about === id)}>
                <Avatar p={people.get(id)} size="h-7 w-7 text-xs" />
                {id === me ? "You" : people.get(id)?.name}
              </button>
            ))}
          </div>
        </>
      )}
      {to && line !== null && (
        <button type="button" disabled={!ready} onClick={send} className="mt-4 h-[62px] w-full rounded-[6px] border-4 border-ink font-display text-xl text-ink disabled:opacity-60" style={{ background: YELLOW, boxShadow: `5px 5px 0 ${PAPER}` }}>
          {ready ? `Send: "${lineText({ day: s.day, from: me, to, line, about: needsAbout ? about : null }, name, s.settings.theme)}"` : "Pick who it's about"}
        </button>
      )}
      {(mine?.inbox ?? []).filter((x) => x.day === s.day).length > 0 && (
        <div className="mt-4 flex flex-col gap-1 border-t-2 pt-3" style={{ borderColor: "#444" }}>
          <span className="font-extrabold">Tonight, to you</span>
          {(mine?.inbox ?? [])
            .filter((x) => x.day === s.day)
            .map((x, i) => (
              <p key={i}>
                <strong>{name(x.from)}</strong>: {lineText(x, name, s.settings.theme)}
              </p>
            ))}
        </div>
      )}
    </Sheet>
  );
}

/** The night screen, identical in shape for every role. */
export function NightScreen({ s, mine, me, hostId, people, go, busy }: { s: MurderPublic; mine: MurderMine | null; me: string; hostId: string; people: Map<string, Person>; go: Go; busy: boolean }) {
  const w = themeOf(s.settings.theme);
  const murderer = mine?.role === "murderer";
  const isHost = me === hostId;
  const alive = s.alive.includes(me);
  const name = (id: string) => (id === me ? "You" : people.get(id)?.name ?? "Someone");
  const options = nightOptions(s, murderer, w);
  const myPick = mine?.pick ?? null;
  const shownAction = (myPick?.action === "nothing" && !murderer ? null : myPick?.action) ?? null;
  const [action, setAction] = useState<string>(shownAction ?? options[0].key);
  const [player, setPlayer] = useState<string | null>(myPick?.player ?? null);
  const [blackmailFor, setBlackmailFor] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"none" | "messages" | "blackmail" | "host">("none");
  const [error, setError] = useState<string | null>(null);
  const ready = (s.ready ?? []).includes(me);
  const labelOf = (k: string) => options.find((o) => o.key === k)?.label ?? k;
  const sentTonight = (mine?.sent ?? []).filter((x) => x.day === s.day).length;
  const inboxTonight = (mine?.inbox ?? []).filter((x) => x.day === s.day).length;

  // Night falls: one soft buzz on every phone.
  const dayRef = useRef(s.day);
  useEffect(() => {
    buzz(30);
    dayRef.current = s.day;
  }, [s.day]);

  async function submit(nextAction: string, nextPlayer: string | null, voteFor: string | null = null) {
    setError(null);
    const isNothing = murderer && (nextAction === "nothing" || nextAction === "watch");
    if (!isNothing && !nextPlayer) return;
    if (murderer && nextAction === "blackmail" && !voteFor) {
      setSheet("blackmail");
      return;
    }
    const out = (await go("night_pick", { day: s.day, action: isNothing ? "nothing" : nextAction, player: isNothing ? null : nextPlayer, voteFor })) as { ok?: boolean; reason?: string } | null;
    if (out && out.ok === false) setError(refusal(out.reason, w));
  }

  const instruction = murderer
    ? (() => {
        const verbs = [s.settings.cards.kill && w.kill.toLowerCase(), s.settings.cards.silence && w.silence.toLowerCase(), s.settings.cards.blackmail && w.blackmail.toLowerCase()].filter(Boolean) as string[];
        if (verbs.length === 0) return "Lie low tonight, and look busy.";
        return `Pick who to ${verbs.length === 1 ? verbs[0] : `${verbs.slice(0, -1).join(", ")} or ${verbs[verbs.length - 1]}`}.`;
      })()
    : s.settings.cards.guard
      ? `Pick who you suspect, or who to ${w.guard.toLowerCase()}.`
      : "Pick who you suspect, or who to watch.";

  if (!alive) {
    return (
      <section className="framed-night flex flex-1 flex-col gap-3">
        <NightHeader s={s} mine={mine} me={me} people={people} />
        <p className="text-lg">You&apos;re out, so you can&apos;t pick tonight. Ghosts can&apos;t talk. Not even a cough.</p>
      </section>
    );
  }

  return (
    <section className="framed-night flex flex-1 flex-col gap-3" data-role-screen="night">
      <NightHeader s={s} mine={mine} me={me} people={people} />
      <p className="text-[17px] leading-snug" data-under-thumb>
        {instruction}
      </p>
      <NightGrid
        ids={s.alive}
        people={people}
        me={me}
        mine={mine}
        s={s}
        picked={myPick?.action === "nothing" ? null : myPick?.player ?? null}
        onPick={(id) => {
          setPlayer(id);
          void submit(action, id);
        }}
      />
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => {
          const on = action === o.key;
          return (
            <button
              key={`${o.key}-${o.label}`}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setAction(o.key);
                if (murderer && (o.key === "nothing" || o.key === "watch")) void submit(o.key, null);
                else if (player) void submit(o.key, player);
              }}
              lang="en" className="h-[58px] rounded-[6px] border-4 px-0.5 text-[15px] font-extrabold leading-tight [hyphens:auto]"
              style={{ background: on ? YELLOW : NIGHT_CARD, color: on ? INK : PAPER, borderColor: PAPER }}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      <p className="text-base font-bold" data-under-thumb>
        {describePick(myPick, w, name, labelOf)}
      </p>
      <p role="alert" className="min-h-[1.25rem] text-sm font-bold" style={{ color: YELLOW }}>
        {error ?? ""}
      </p>
      <button
        type="button"
        onClick={() => setSheet("messages")}
        className="flex h-[54px] items-center justify-center gap-2.5 rounded-[6px] border-4 text-lg font-extrabold"
        style={{ background: NIGHT_CARD, borderColor: PAPER, color: PAPER }}
      >
        <svg width="28" height="20" viewBox="0 0 28 20" aria-hidden>
          <rect x="2" y="2" width="24" height="16" rx="2" fill="none" stroke={PAPER} strokeWidth="3" />
          <path d="M3 3 L14 12 L25 3" fill="none" stroke={PAPER} strokeWidth="3" strokeLinejoin="round" />
        </svg>
        Send a message
        <span className="text-[15px] font-bold">
          ({sentTonight} sent{inboxTonight ? `, ${inboxTonight} in` : ""})
        </span>
      </button>
      <div className="flex-grow" />
      <button
        type="button"
        aria-pressed={ready}
        disabled={busy}
        onClick={() => go("ready", { day: s.day, phase: "night", ready: !ready })}
        className="h-[68px] rounded-[6px] border-4 font-display text-[25px] disabled:opacity-60"
        style={ready ? { background: NIGHT_CARD, color: PAPER, borderColor: PAPER, boxShadow: `5px 5px 0 ${PAPER}` } : { background: YELLOW, color: INK, borderColor: INK, boxShadow: `5px 5px 0 ${PAPER}` }}
      >
        {ready ? "Ready. Phone up till morning." : "Ready for morning"}
      </button>
      {isHost && (
        <button type="button" onClick={() => setSheet("host")} className="self-center text-sm font-bold underline" style={{ color: PAPER }}>
          Host menu
        </button>
      )}
      {sheet === "messages" && <MessageSheet s={s} mine={mine} me={me} people={people} name={name} go={go} onClose={() => setSheet("none")} />}
      {sheet === "blackmail" && player && (
        <Sheet title={`${w.blackmail}: ${name(player)}`} onClose={() => setSheet("none")}>
          <p className="mb-3 font-bold">Tomorrow {name(player)} has to vote for:</p>
          <div className="grid grid-cols-3 gap-2">
            {s.alive
              .filter((x) => x !== player)
              .map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={blackmailFor === id}
                  onClick={async () => {
                    setBlackmailFor(id);
                    setSheet("none");
                    await submit("blackmail", player, id);
                  }}
                  className="flex h-16 flex-col items-center justify-center rounded-[6px] border-[3px] text-sm font-extrabold"
                  style={{ background: NIGHT_CARD, color: PAPER, borderColor: PAPER }}
                >
                  <Avatar p={people.get(id)} size="h-7 w-7 text-xs" />
                  {id === me ? "You" : people.get(id)?.name}
                </button>
              ))}
          </div>
        </Sheet>
      )}
      {sheet === "host" && (
        <Sheet title="Host menu" onClose={() => setSheet("none")}>
          <p className="mb-3 text-lg font-bold">
            {(s.ready ?? []).filter((id) => s.alive.includes(id)).length} of {s.alive.length} ready. Morning comes at {Math.floor(s.alive.length / 2) + 1}, once the choices are in.
          </p>
          <button
            type="button"
            onClick={() => {
              setSheet("none");
              void go("end_night", { day: s.day });
            }}
            className="h-14 w-full rounded-[6px] border-4 font-extrabold"
            style={{ background: NIGHT_CARD, color: PAPER, borderColor: PAPER }}
          >
            A phone has gone quiet: end the night
          </button>
        </Sheet>
      )}
    </section>
  );
}

function NightHeader({ s, mine, me, people }: { s: MurderPublic; mine: MurderMine | null; me: string; people: Map<string, Person> }) {
  return (
    <div className="flex items-start justify-between">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2.5">
          <h2 className="m-0 font-display text-[44px] leading-none" style={{ color: PAPER }}>
            Night {s.day}
          </h2>
          <svg className="framed-moon" width="46" height="46" viewBox="0 0 58 58" aria-hidden>
            <circle cx="29" cy="29" r="24" fill={YELLOW} stroke={PAPER} strokeWidth="4" />
            <circle cx="41" cy="21" r="19" fill={INK} />
          </svg>
        </div>
        <div className="text-xl font-extrabold">Keep your phone up.</div>
      </div>
      <RoleCard mine={mine} s={s} people={people} me={me} variant="corner" />
    </div>
  );
}

"use client";

// Framed stage 4: the end (CEO seat brief, claude/framed-ux-brief-v1.md, section 9). Every card
// turns over in turn, on every phone together; then what really happened, night by night; then
// awards, with nobody last. No scores.

import { useEffect, useRef } from "react";
import { awardsOf, endFlipAt, flipOrder, lineWords, type Deed, type MurderPublic, type VoteDay, type Whisper } from "@/games/murder/shape";
import { cap, themeOf, type ThemeWords } from "@/games/murder/themes";
import { useServerNow } from "./framed-reveal";
import { buzz } from "./framed-night";
import { useThemeBackdrop } from "./frame-art";
import { Avatar, type Person } from "./mr-white-play";

const RED = "#b3121b";
const GREEN = "#2BD67B";
const YELLOW = "#FFD23F";

export function endWords(s: MurderPublic, w: ThemeWords): { title: string; line: string } {
  const one = s.settings.murderers === 1;
  if (s.winner === "murderers")
    return { title: one ? `The ${cap(w.bad)} wins!` : `The ${cap(w.bads)} win!`, line: s.settings.targets === 1 ? "The target was framed." : "Every target was framed." };
  const caught = (s.endReveal?.murderers ?? []).every((id) => !s.alive.includes(id));
  if (caught) return { title: `The ${cap(w.goods)} win!`, line: one ? `The ${cap(w.bad)} was caught.` : `Every ${cap(w.bad)} was caught.` };
  return { title: `The ${cap(w.goods)} win!`, line: "Only two left." };
}

/** "Night 1: the Murderers silenced Cara." */
export function deedLine(d: Deed, s: MurderPublic, w: ThemeWords, who: (id: string) => string): string {
  const one = s.settings.murderers === 1;
  const they = one ? `the ${cap(w.bad)}` : `the ${cap(w.bads)}`;
  if (d.action === "undecided") return one ? `${they} didn't choose.` : `${they} couldn't agree.`;
  if (d.action === "nothing" || !d.player) return `${they} lay low.`;
  if (d.action === "kill") return d.guarded ? `${they} came for ${who(d.player)}, but ${who(d.player)} ${who(d.player) === "you" ? "were" : "was"} guarded.` : `${they} ${w.did.kill(who(d.player))}.`;
  if (d.action === "silence") return `${they} ${w.did.silence(who(d.player))}.`;
  return `${they} ${w.did.blackmail(who(d.player), who(d.voteFor ?? ""))}.`;
}

/** "Day 1: Ben was voted out with 4 votes. Innocent, and a target." */
export function dayLine(v: VoteDay, w: ThemeWords, who: (id: string) => string): string {
  if (!v.out) return "the vote was a tie. Nobody left.";
  const n = v.entries.filter((e) => e.vote === v.out).length;
  const name = cap(who(v.out));
  const was = name === "You" ? "were" : "was";
  const votes = `${n} ${n === 1 ? "vote" : "votes"}`;
  if (v.pardoned) return `${name} ${was} voted out with ${votes}, then saved by the ${w.pardon}.`;
  return `${name} ${was} voted out with ${votes}. ${v.role === "murderer" ? "Guilty!" : v.target ? "Innocent, and a target." : "Innocent."}`;
}

function Moon() {
  return (
    <svg width="22" height="22" viewBox="0 0 58 58" aria-hidden className="mt-0.5 shrink-0">
      <circle cx="29" cy="29" r="24" fill={YELLOW} stroke="#111" strokeWidth="5" />
      <circle cx="41" cy="21" r="19" fill="#fff" />
    </svg>
  );
}
function Sun() {
  return (
    <svg width="22" height="22" viewBox="0 0 20 20" aria-hidden className="mt-0.5 shrink-0">
      <circle cx="10" cy="10" r="7" fill={YELLOW} stroke="#111" strokeWidth="2.5" />
    </svg>
  );
}

function Replay({ s, w, me, people }: { s: MurderPublic; w: ThemeWords; me: string; people: Map<string, Person> }) {
  const who = (id: string) => (id === me ? "you" : people.get(id)?.name ?? "someone");
  const text = (l: Whisper) => lineWords(l.line, w.key, l.about ? who(l.about) : "someone");
  const nights = s.endReveal?.nights ?? [];
  const lies = s.endReveal?.lies ?? [];
  const days = [...new Set([...nights.map((n) => n.day), ...s.votes.map((v) => v.day)])].sort((a, b) => a - b);
  return (
    <div className="card flex flex-col gap-3 px-4 py-4">
      <h3 className="font-display text-2xl leading-tight">What really happened</h3>
      {days.map((day) => (
        <div key={day} className="flex flex-col gap-2">
          {nights
            .filter((n) => n.day === day)
            .map((n) => (
              <p key="n" className="flex gap-2 text-lg leading-snug">
                <Moon />
                <span>
                  <strong>Night {day}:</strong> {deedLine(n, s, w, who)}
                </span>
              </p>
            ))}
          {lies
            .filter((l) => l.day === day)
            .map((l, i) => (
              <div key={i} className="ml-7 flex flex-col rounded-[6px] border-[3px] border-ink bg-ground px-3 py-1.5" style={{ backgroundImage: "none" }}>
                <span className="text-sm font-bold">
                  {cap(who(l.from))} to {who(l.to)}, night {day}:
                </span>
                <span className="font-display text-xl leading-tight">&quot;{text(l)}&quot;</span>
              </div>
            ))}
          {s.votes
            .filter((v) => v.day === day && v.entries.length > 0)
            .map((v) => (
              <p key="d" className="flex gap-2 text-lg leading-snug">
                <Sun />
                <span>
                  <strong>Day {day}:</strong> {dayLine(v, w, who)}
                </span>
              </p>
            ))}
        </div>
      ))}
    </div>
  );
}

/** "Dad, Rook and Ava". */
const joinNames = (n: string[]) => (n.length < 2 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`);

const spell = (sec: number) => {
  if (sec < 60) return `${sec} ${sec === 1 ? "second" : "seconds"}`;
  const m = Math.round(sec / 60);
  return `${m} ${m === 1 ? "minute" : "minutes"}`;
};

export function lengthLine(s: MurderPublic): string | null {
  const avg = (ph: "night" | "day") => {
    const t = (s.timings ?? []).filter((x) => x.phase === ph);
    return t.length ? Math.round(t.reduce((n, x) => n + x.seconds, 0) / t.length) : null;
  };
  const n = avg("night");
  const d = avg("day");
  if (n === null) return null;
  return d === null ? `Nights took ${spell(n)} on average.` : `Nights took ${spell(n)} on average, days ${spell(d)}.`;
}

export function FramedEnd({ s, me, isHost, people, busy, onAgain, onBack, pastVotes }: { s: MurderPublic; me: string; isHost: boolean; people: Map<string, Person>; busy: boolean; onAgain: () => void; onBack: () => void; pastVotes: React.ReactNode }) {
  const w = themeOf(s.settings?.theme);
  useThemeBackdrop(w.key, false);
  const order = flipOrder(s);
  const at = (id: string) => (s.endedAt ? endFlipAt(s.endedAt, order.indexOf(id)) : 0);
  const last = s.endedAt ? endFlipAt(s.endedAt, order.length - 1) + 700 : 0;
  const now = useServerNow(last);
  const all = now >= last;
  const flipped = order.filter((id) => now >= at(id)).length;
  // One soft tick as each card turns, the same on every phone. None for a phone that arrives late.
  const ticked = useRef(flipped);
  useEffect(() => {
    if (flipped > ticked.current && !all) buzz(20);
    ticked.current = flipped;
  }, [flipped, all]);
  const name = (id: string) => (id === me ? "You" : people.get(id)?.name ?? "Someone");
  const end = s.endReveal;
  const words = endWords(s, w);
  const awards = awardsOf(s);
  const list = (ids: string[]) => (ids.length > 3 ? `${ids.length} players` : joinNames(ids.map(name)));
  const time = lengthLine(s);
  return (
    <section className="flex flex-1 flex-col gap-4">
      <div className="rounded-[6px] border-4 border-ink px-4 py-3 text-ink shadow-[5px_5px_0_#111]" style={{ background: s.winner === "guests" ? GREEN : YELLOW }}>
        <h2 className="font-display text-4xl leading-none">{words.title}</h2>
        <p className="mt-1 text-lg font-extrabold">{words.line}</p>
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        {s.team.map((id) => {
          const up = now >= at(id);
          const bad = !!end?.murderers.includes(id);
          const target = !!end?.targets.includes(id);
          const framed = target && s.votes.some((v) => v.out === id && !v.pardoned);
          if (!up)
            return (
              <div key={id} className="flex h-[118px] flex-col items-center justify-center gap-1 rounded-[6px] border-4 border-ink" style={{ background: YELLOW }}>
                <span className="font-display text-4xl leading-none">?</span>
                <span className="max-w-full truncate px-1 font-bold">{name(id)}</span>
              </div>
            );
          return (
            <div key={id} className={`framed-flip-in relative flex h-[118px] flex-col items-center justify-center gap-0.5 rounded-[6px] border-4 bg-surface px-1 text-center ${bad ? "framed-glow-red" : ""}`} style={{ borderColor: bad ? RED : "#111" }}>
              <Avatar p={people.get(id)} size="h-12 w-12 text-xl" />
              <span className="max-w-full truncate font-bold leading-tight">{name(id)}</span>
              <span className="text-sm font-extrabold leading-tight" style={{ color: bad ? RED : "#111" }}>
                {bad ? cap(w.bad) : target ? (framed ? "Target: framed" : "Target: safe") : cap(w.good)}
              </span>
            </div>
          );
        })}
      </div>
      {all && (
        <>
          <Replay s={s} w={w} me={me} people={people} />
          {awards.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5">
              {awards.map((a) => (
                <div key={a.key} className="framed-slide-in flex items-center gap-2 rounded-[6px] border-4 border-ink px-2 py-2" style={{ background: YELLOW }}>
                  <Avatar p={people.get(a.ids[0])} size="h-10 w-10 text-base" />
                  <div className="flex min-w-0 flex-col">
                    <span className="font-display text-base leading-tight">{a.title}</span>
                    <span className="font-extrabold leading-tight [overflow-wrap:anywhere]">{list(a.ids)}</span>
                    <span className="text-sm leading-tight">{a.why}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
          {pastVotes}
          {time && <p className="text-center text-sm font-bold">{time}</p>}
        </>
      )}
      {isHost ? (
        <div className="mt-auto grid grid-cols-2 gap-3">
          <button type="button" disabled={busy} onClick={onAgain} className="btn btn-primary h-[62px] font-display text-[22px]">
            Play again
          </button>
          <button type="button" disabled={busy} onClick={onBack} className="btn btn-secondary h-[62px] px-2 text-lg font-extrabold leading-tight">
            Back to the room
          </button>
        </div>
      ) : (
        <p className="mt-auto text-center font-bold">Waiting for the host</p>
      )}
    </section>
  );
}

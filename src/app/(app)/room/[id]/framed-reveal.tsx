"use client";

// Framed stage 2: the public moments (CEO seat brief, claude/framed-ux-brief-v1.md, sections 5
// and 7). The morning news, the vote count and the unmasking are timed from server timestamps
// with every phone's clock lined up to the server's, so they land on every phone together.

import { useEffect, useRef, useState } from "react";
import { MORNING_MS, voteTimes, type MurderMine, type MurderPublic, type VoteDay } from "@/games/murder/shape";
import { art, cap, type ThemeWords } from "@/games/murder/themes";
import { useServerOffset } from "@/lib/client/clock";
import { buzz } from "./framed-night";
import { Avatar, type Person } from "./mr-white-play";

/** The server's time now. Ticks until the given server time (or always, for null), then stops. */
export function useServerNow(until: number | null, every = 100): number {
  const offset = useServerOffset();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const step = () => {
      setNow(Date.now());
      return until === null || Date.now() + offset < until;
    };
    if (!step()) return;
    const t = setInterval(() => {
      if (!step()) clearInterval(t);
    }, every);
    return () => clearInterval(t);
  }, [until, every, offset]);
  return now + offset;
}

/** Buzz once when a moment arrives, but not when a phone opens the page long after it. */
function useBuzzAt(at: number | null, now: number, pattern: number | number[], key: string) {
  const done = useRef<string | null>(null);
  useEffect(() => {
    if (at === null || done.current === key) return;
    if (now >= at) {
      done.current = key;
      if (now - at < 1500) buzz(pattern);
    }
  }, [at, now, pattern, key]);
}

/** A rubber stamp: OUT, GUILTY, INNOCENT, PARDONED. Slams in once. */
export function Stamp({ text, colour, size = "text-4xl", tilt = -6 }: { text: string; colour: string; size?: string; tilt?: number }) {
  return (
    <span className={`framed-stamp inline-block rounded-[10px] border-[5px] px-4 py-1 font-display leading-none ${size}`} style={{ color: colour, borderColor: colour, ["--tilt" as string]: `${tilt}deg`, transform: `rotate(${tilt}deg)` }}>
      {text}
    </span>
  );
}

const GREEN = "#1f7a3e";
const RED = "#b3121b";

/** Is the morning news still on? Then the day screen waits behind it. */
export function morningOn(s: MurderPublic, phase: string, now: number): boolean {
  if (phase !== "day" || !s.morning || !s.phaseStartedAt) return false;
  return now < Date.parse(s.phaseStartedAt) + MORNING_MS;
}

export function MorningNews({ s, me, w, people, now, last = false }: { s: MurderPublic; me: string; w: ThemeWords; people: Map<string, Person>; now: number; last?: boolean }) {
  const m = s.morning!;
  const start = Date.parse(s.phaseStartedAt!);
  const name = (id: string) => (id === me ? "You" : people.get(id)?.name ?? "Someone");
  useBuzzAt(start, now, [120, 60, 120], `morning-${s.day}`);
  const t = Math.max(0, now - start);
  const newsIn = t > 600;
  const left = Math.max(0, Math.min(1, (t - 1200) / (MORNING_MS - 1200)));
  const lines: React.ReactNode[] = [];
  if (m.killed)
    lines.push(
      <div key="k" className="flex flex-col items-center gap-3">
        <div className="relative">
          <span className="block grayscale">
            <Avatar p={people.get(m.killed)} size="h-24 w-24 text-4xl" />
          </span>
          {t > 1400 && (
            <span className="absolute left-1/2 top-[70%] -translate-x-1/2 -translate-y-1/2">
              <Stamp text="OUT" colour={RED} />
            </span>
          )}
        </div>
        <p className="text-center font-display text-3xl leading-tight">{w.killed(name(m.killed), m.killed === me)}</p>
        <p className="text-center text-lg font-bold">{m.killed === me ? "You are out." : `${name(m.killed)} is out.`}</p>
      </div>
    );
  if (m.guarded) lines.push(<p key="g" className="text-center font-display text-2xl leading-tight">{w.saved(name(m.guarded), m.guarded === me)}</p>);
  if (m.silenced) lines.push(<p key="s" className="text-center font-display text-2xl leading-tight">{w.silenced(name(m.silenced), m.silenced === me)}</p>);
  if (m.blackmail) lines.push(<p key="b" className="text-center font-display text-2xl leading-tight">{w.blackmailed}</p>);
  if (!lines.length) lines.push(<p key="q" className="text-center font-display text-3xl leading-tight">{w.quietNight}</p>);
  return (
    // The sweep from ink back to paper is driven by the server time, so a phone that redraws
    // part-way through does not replay it.
    <section className="flex flex-1 flex-col items-center gap-5 rounded-[6px] pt-4 transition-colors duration-700" style={{ background: t < 150 ? "#111111" : "transparent" }}>
      <span className="framed-sun" aria-hidden>
        <svg width="72" height="72" viewBox="0 0 72 72">
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1="36" y1="6" x2="36" y2="14" stroke="#111" strokeWidth="4" strokeLinecap="round" transform={`rotate(${i * 45} 36 36)`} />
          ))}
          <circle cx="36" cy="36" r="17" fill="#FFD23F" stroke="#111" strokeWidth="4" />
        </svg>
      </span>
      <h2 className="font-display text-4xl leading-none">{w.morningTitle}</h2>
      <p className="text-lg">Night {s.day} is over. Here&apos;s what happened.</p>
      <div className="flex w-full flex-col gap-4 transition-opacity duration-300" style={{ opacity: newsIn ? 1 : 0 }}>
        {lines}
      </div>
      <div className="mt-auto flex w-full flex-col gap-2">
        <p className="text-center font-bold">{last ? "The game is over" : `Day ${s.day} starts in a moment`}</p>
        <div className="h-4 w-full overflow-hidden rounded-full border-[3px] border-ink bg-surface">
          <div className="h-full bg-[#FFD23F]" style={{ width: `${left * 100}%` }} />
        </div>
      </div>
    </section>
  );
}

/** The vote count and the unmasking, shown on every phone at the same moment. */
export function VoteReveal({
  s,
  v,
  phase,
  me,
  mine,
  w,
  people,
  now,
  pardonChoice,
}: {
  s: MurderPublic;
  v: VoteDay;
  phase: string;
  me: string;
  mine: MurderMine | null;
  w: ThemeWords;
  people: Map<string, Person>;
  now: number;
  pardonChoice: React.ReactNode;
}) {
  const t = voteTimes(v)!;
  const name = (id: string) => (id === me ? "You" : people.get(id)?.name ?? "Someone");
  const shown = v.entries.filter((_, i) => now >= t.voteAt(i)).length;
  const counting = now < t.spotlight;
  const lastShown = shown > 0 ? `${v.day}-${shown}` : null;
  useBuzzAt(t.counted, now, [40, 40, 40, 40, 40, 40, 40], `drum-${v.day}`);
  useBuzzAt(shown > 0 ? t.voteAt(shown - 1) : null, now, 25, `vote-${lastShown}`);
  useBuzzAt(t.unmask, now, v.role === "murderer" && !v.pardoned ? [300, 80, 300] : 80, `unmask-${v.day}-${v.settledAt}`);

  const tally = new Map<string, number>();
  for (const e of v.entries.slice(0, shown)) tally.set(e.vote, (tally.get(e.vote) ?? 0) + 1);
  // Every player who was in the vote gets a bar from the start, in seat order, so the empty bars
  // give nothing away before the count (CEO seat, 25 Dec). A Showdown has just its two.
  const inVote = new Set([...v.entries.map((e) => e.voter), ...v.entries.map((e) => e.vote)]);
  const candidates = v.showdown ? [v.showdown.caller, v.showdown.opponent] : s.team.filter((id) => inVote.has(id));
  const most = Math.max(1, ...tally.values());
  const unmasked = t.unmask !== null && now >= t.unmask;
  const myTargets = mine?.role === "murderer" ? mine.targets ?? [] : [];
  const toGo = Math.max(0, myTargets.length - s.framed);

  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-display text-4xl leading-none">{counting ? (shown ? "Counting..." : "The votes are in") : v.out ? `${name(v.out)} ${v.out === me ? "are" : "is"} out!` : "It's a tie!"}</h2>
      {v.showdown && (
        <p className="text-lg font-bold">
          {name(v.showdown.caller)} against {name(v.showdown.opponent)}. The house picks one to go.
        </p>
      )}
      {unmasked && v.out && (
        <div className="card framed-slide-in flex flex-col items-center gap-3 px-5 py-5 text-center">
          <div className="relative">
            <Avatar p={people.get(v.out)} size="h-24 w-24 text-4xl" />
            <span className="absolute left-1/2 top-[70%] -translate-x-1/2 -translate-y-1/2">
              {v.pardoned ? <Stamp text="PARDONED" colour={GREEN} size="text-3xl" /> : v.role === "murderer" ? <Stamp text="GUILTY" colour={RED} /> : <Stamp text="INNOCENT" colour={GREEN} size="text-3xl" />}
            </span>
          </div>
          {v.pardoned ? (
            <p className="font-display text-2xl leading-tight">
              {w.pardon} used. {name(v.out)} {v.out === me ? "stay" : "stays"}, and {v.out === me ? "your" : "their"} secret stays too.
            </p>
          ) : (
            <>
              <p className="font-display text-2xl leading-tight">{w.votedOut(name(v.out), v.out === me)}</p>
              <p className="text-xl font-bold">
                {name(v.out)} {v.out === me ? "were" : "was"} {v.role === "murderer" ? (s.settings.murderers > 1 ? `${art(cap(w.bad))}!` : `the ${cap(w.bad)}!`) : `${art(cap(w.good))}.`}
              </p>
              {myTargets.includes(v.out) && v.role !== "murderer" && (
                <p className="text-sm font-bold">
                  {name(v.out)} was one of yours to frame. {toGo > 0 ? `${toGo} to go.` : "That's all of them."}
                </p>
              )}
            </>
          )}
        </div>
      )}
      <div className="card flex flex-col gap-2 px-4 py-4">
        {v.entries.slice(0, shown).map((e) => (
          <p key={e.voter} className="framed-slide-in flex items-center gap-2 text-lg">
            <Avatar p={people.get(e.voter)} size="h-7 w-7 text-xs" />
            <strong>{name(e.voter)}</strong> {e.voter === me ? "vote" : "votes"}
            <svg width="26" height="14" viewBox="0 0 26 14" aria-hidden>
              <path d="M2 7 H22 M16 2 L23 7 L16 12" fill="none" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <Avatar p={people.get(e.vote)} size="h-7 w-7 text-xs" />
            <strong>{name(e.vote)}</strong>
          </p>
        ))}
        {counting && <p className="text-muted">{shown < v.entries.length ? "..." : ""}</p>}
      </div>
      <div className="flex flex-col gap-2">
        {candidates.map((id) => (
          <div key={id} className="flex items-center gap-2">
            <span className="w-20 truncate font-bold">{name(id)}</span>
            <div className="h-6 flex-1 overflow-hidden rounded-[6px] border-[3px] border-ink bg-surface">
              <div className="h-full bg-[#FFD23F] transition-[width] duration-500" style={{ width: `${((tally.get(id) ?? 0) / most) * 100}%` }} />
            </div>
            <span className="w-6 text-right font-display text-xl">{tally.get(id) ?? 0}</span>
          </div>
        ))}
      </div>
      {!counting && !v.out && <p className="text-lg font-bold">The vote was tied. Nobody leaves today.</p>}
      {!counting && v.out && phase === "pardon" && pardonChoice}
    </div>
  );
}

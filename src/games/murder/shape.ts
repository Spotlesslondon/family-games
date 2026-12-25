// Murder at Ashworth Hall, rebuilt 22 Nov 2026 as a hidden-murderer game the
// players drive (Joshua, 22 Nov: "The aim of the game is to frame someone").
// Rules are in claude/ashworth-hall-rebuild-v0.md. Copy is a tech lead draft
// for the CEO seat to rewrite.

import { art, cap, themeOf, type ThemeKey } from "./themes";

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 12;
/** Guards needed on one player to stop a kill (Joshua, 22 Nov 13:35: guests need a reason to tap at night). */
export const GUARDS_TO_SAVE = 2;
// No timers in this game (Joshua, 22 Nov 18:42): night and day move on when more
// than half the players still in have pressed ready (and, at night, the
// murderers have agreed). How long each took is logged for the table test.

/** Night messages (Joshua, 22 Nov 14:05): named, ready-made lines only, so every
 * phone is busy at night and nobody can type free text to anyone else. A line
 * with {about} names a second player. */
// The ten lines are the CEO seat's (claude/framed-ux-brief-v1.md, 24 Dec).
export const QUICK_LINES: { text: string; about: boolean }[] = [
  { text: "I trust you.", about: false },
  { text: "I don't trust you.", about: false },
  { text: "I think it's {about}.", about: true },
  { text: "Watch {about} tomorrow.", about: true },
  { text: "Don't believe {about}.", about: true },
  { text: "Vote with me tomorrow.", about: false },
  { text: "Back me up tomorrow.", about: false },
  { text: "I'm {good}. Honest.", about: false },
  { text: "Who do you think it is?", about: false },
  { text: "Shh. Act normal.", about: false },
];
/** A ready-made line in the theme's words: "I'm an Apprentice. Honest." */
export const lineWords = (line: number, theme: ThemeKey, about: string) =>
  (QUICK_LINES[line]?.text ?? "").replace("{about}", about).replace("{good}", art(cap(themeOf(theme).good)));
export const MAX_MESSAGES_PER_NIGHT = 10;

export interface Whisper {
  day: number;
  from: string;
  to: string;
  line: number;
  about: string | null;
}
export const POINTS_MURDERER_WIN = 5;
export const POINTS_GUEST_WIN = 3;

export type CardKey = "kill" | "silence" | "blackmail" | "pardon" | "showdown" | "guard";
export const MURDERER_CARDS: CardKey[] = ["kill", "silence", "blackmail"];
export const GUEST_CARDS: CardKey[] = ["pardon", "showdown"];

export interface MurderSettings {
  /** Words and colours only; the rules are the same in every theme. */
  theme: ThemeKey;
  murderers: number;
  targets: number;
  /** Kills each murderer brings to the game, pooled. */
  killsEach: number;
  cards: Record<CardKey, boolean>;
}

/** A night choice. Guests make one too (who they guard), so every phone is busy at night and every guest has a reason to choose. */
export interface NightPick {
  action: "kill" | "silence" | "blackmail" | "nothing" | "suspect" | "guard" | "watch" | "trust" | "doubt";
  player: string | null;
  /** Blackmail only: who the blackmailed guest must vote for tomorrow. */
  voteFor?: string | null;
}

export interface VoteDay {
  day: number;
  showdown: { caller: string; opponent: string } | null;
  /** Revealed only after everyone has voted. */
  entries: { voter: string; vote: string }[];
  out: string | null;
  pardoned: boolean;
  /** Role of who left, shown at the reveal. */
  role: "murderer" | "guest" | null;
  target: boolean;
  blackmail: boolean;
  /** Server time the votes were counted: the reveal on every phone is timed from this. */
  countedAt?: string | null;
  /** Server time the result was settled (after any Pardon decision): the unmasking is timed from this. */
  settledAt?: string | null;
}

// Public moments are timed from server timestamps, so every phone shows them together
// (Framed brief, 24 Dec: "lands on every phone at the same instant").
export const MORNING_MS = 4500;
export const GHOST_GUESS_POINTS = 1;
export const GHOST_LOCK_POINTS = 3;
export const VOTE_INTRO_MS = 1800;
export const PER_VOTE_MS = 1000;
export const SPOTLIGHT_MS = 1800;
export const UNMASK_HOLD_MS = 6500;

export interface VoteTimes {
  counted: number;
  /** When vote i (0-based) lands. */
  voteAt: (i: number) => number;
  spotlight: number;
  /** null while a Pardon decision is pending, or when nobody went out. */
  unmask: number | null;
  /** When night falls (or the game ends) by itself; null while a Pardon decision is pending. */
  moveOn: number | null;
}

export function voteTimes(v: VoteDay): VoteTimes | null {
  if (!v.countedAt) return null;
  const counted = Date.parse(v.countedAt);
  const voteAt = (i: number) => counted + VOTE_INTRO_MS + i * PER_VOTE_MS;
  const spotlight = voteAt(v.entries.length) - PER_VOTE_MS + 700;
  if (!v.settledAt) return { counted, voteAt, spotlight, unmask: null, moveOn: null };
  if (!v.out) return { counted, voteAt, spotlight, unmask: null, moveOn: spotlight + UNMASK_HOLD_MS };
  const unmask = Math.max(Date.parse(v.settledAt) + 700, spotlight + SPOTLIGHT_MS);
  return { counted, voteAt, spotlight, unmask, moveOn: unmask + UNMASK_HOLD_MS };
}

/** What the murderers did on one night. Kept in their own private rows until the game is over. */
export interface Deed {
  day: number;
  action: "kill" | "silence" | "blackmail" | "nothing" | "undecided";
  player: string | null;
  voteFor?: string | null;
  /** A kill the guards stopped. */
  guarded?: boolean;
}

/** The end, once. Built when somebody wins; before that nothing here exists in public state. */
export interface EndReveal {
  murderers: string[];
  targets: string[];
  ghosts?: Record<string, number>;
  nights?: Deed[];
  /** A few of the murderers' night messages, so their lies get their laugh. Guests' messages stay private. */
  lies?: Whisper[];
}

export const LIES_PER_NIGHT = 2;
/** Which lines make the best lies, best first: "I'm a Guest. Honest.", "I trust you.", "Shh. Act normal." */
const LIE_ORDER = [7, 0, 9, 2, 4, 3, 1, 5, 6, 8];

export function pickLies(sent: Whisper[]): Whisper[] {
  const nights = [...new Set(sent.map((w) => w.day))].sort((a, b) => a - b);
  return nights.flatMap((day) =>
    sent
      .filter((w) => w.day === day)
      .sort((a, b) => LIE_ORDER.indexOf(a.line) - LIE_ORDER.indexOf(b.line))
      .slice(0, LIES_PER_NIGHT)
  );
}

export type AwardKey = "liar" | "eye" | "framed" | "ghost";
export interface Award {
  key: AwardKey;
  title: string;
  ids: string[];
  why: string;
}

/** Awards for the final screen, and nobody last. An award nobody earned is left out. */
export function awardsOf(s: MurderPublic): Award[] {
  const end = s.endReveal;
  if (!end) return [];
  const w = themeOf(s.settings.theme);
  const bad = (id: string) => end.murderers.includes(id);
  const best = (ids: string[], score: (id: string) => number, least: number) => {
    const top = Math.max(-Infinity, ...ids.map(score));
    return top < least ? [] : ids.filter((id) => score(id) === top);
  };
  const entries = s.votes.flatMap((v) => v.entries.map((e) => ({ ...e, day: v.day })));
  const against = (id: string) => entries.filter((e) => e.vote === id).length;
  // A forced vote says nothing about the voter's eye.
  const forced = (e: { voter: string; vote: string; day: number }) =>
    (end.nights ?? []).some((d) => d.day === e.day && d.action === "blackmail" && d.player === e.voter && d.voteFor === e.vote);
  const own = entries.filter((e) => !forced(e));
  const right = (id: string) => own.filter((e) => e.voter === id && bad(e.vote)).length;
  const cast = (id: string) => own.filter((e) => e.voter === id).length;
  const lasted = (id: string) => s.departed.find((d) => d.id === id)?.day ?? Infinity;
  const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
  const out: Award[] = [];

  // Best liar: the murderer who lasted longest, then the one with fewest votes against them.
  const longest = Math.max(...end.murderers.map(lasted));
  const liars = end.murderers.filter((id) => lasted(id) === longest);
  const liar = best(liars, (id) => -against(id), -Infinity);
  if (liar.length) out.push({ key: "liar", title: "Best liar", ids: liar, why: longest === Infinity ? "Never caught" : `Lasted to day ${longest}` });

  // Sharpest eye: most votes for a murderer; level players are split by who wasted fewest votes.
  const goods = s.team.filter((id) => !bad(id));
  const sharp = best(goods, right, 1);
  const eye = best(sharp, (id) => right(id) / cast(id), 0);
  if (eye.length) out.push({ key: "eye", title: "Sharpest eye", ids: eye, why: `${plural(right(eye[0]), "vote")} for ${s.settings.murderers === 1 ? `the ${cap(w.bad)}` : right(eye[0]) === 1 ? `a ${cap(w.bad)}` : cap(w.bads)}` });

  const framed = best(goods, against, 1);
  if (framed.length) out.push({ key: "framed", title: "Most framed", ids: framed, why: `${plural(against(framed[0]), "vote")}, and innocent` });

  const g = end.ghosts ?? {};
  const ghost = best(Object.keys(g), (id) => g[id], 1);
  if (ghost.length) out.push({ key: "ghost", title: "Best ghost", ids: ghost, why: plural(g[ghost[0]], "point") });
  return out;
}

/** The end screen is timed from the server, so the cards turn over on every phone together. */
export const END_FIRST_FLIP_MS = 900;
export const END_FLIP_MS = 450;
/** The order the cards turn over: guests first, murderers last. Seats in the grid never move. */
export const flipOrder = (s: MurderPublic) => {
  const bad = s.endReveal?.murderers ?? [];
  return [...s.team.filter((id) => !bad.includes(id)), ...s.team.filter((id) => bad.includes(id))];
};
export const endFlipAt = (endedAt: string, i: number) => Date.parse(endedAt) + END_FIRST_FLIP_MS + i * END_FLIP_MS;

/** When the news of a night that ended the game has played, and phones may move on to the end. */
export const nightEndMoveOn = (s: MurderPublic): number | null =>
  s.winner && s.morning && s.phaseStartedAt && s.votes[s.votes.length - 1]?.day !== s.day ? Date.parse(s.phaseStartedAt) + MORNING_MS : null;

export interface Departure {
  id: string;
  how: "killed" | "sent_away";
  day: number;
  role: "murderer" | "guest";
}

export interface MurderPublic {
  settings: MurderSettings;
  team: string[];
  alive: string[];
  departed: Departure[];
  day: number;
  /** How many phones have made tonight's choice. Shown to the host only. */
  nightReady: number;
  /** Who has pressed "ready" in this night or day. Everyone has the button, murderers included. */
  ready: string[];
  phaseStartedAt: string | null;
  /** How long each night and day took, for the table test. */
  timings: { phase: "night" | "day"; day: number; seconds: number }[];
  killsLeft: number;
  /** What the morning brought. */
  morning: { killed: string | null; silenced: string | null; blackmail: boolean; guarded?: string | null } | null;
  silenced: string | null;
  blackmailToday: boolean;
  election: { round: 1 | 2; candidates: string[] | null; voted: string[]; firstRound: Record<string, number> | null } | null;
  cardHolder: string | null;
  electionDone: boolean;
  pardonUsed: boolean;
  showdownUsed: boolean;
  /** A card holder who has left must hand the card on. */
  passing: string | null;
  voted: string[];
  votes: VoteDay[];
  framed: number;
  winner: "murderers" | "guests" | null;
  /** Revealed at the end: who the murderers were and who they had to frame. */
  endReveal: EndReveal | null;
  /** Server time the final screen opened. */
  endedAt?: string | null;
  scores: Record<string, number>;
  finished: boolean;
}

export interface MurderMine {
  role: "murderer" | "guest";
  /** Murderers only. */
  partners?: string[];
  targets?: string[];
  pick?: NightPick | null;
  partnerPicks?: Record<string, NightPick | null>;
  /** What the murderers have done so far, for the replay at the end. Nothing they do not already know. */
  deeds?: Deed[];
  /** Guests only, while blackmailed: the vote they must cast today. */
  mustVote?: string | null;
  /** Private until everyone has voted. */
  vote?: string | null;
  elect?: string | null;
  /** Ghosts (players who are out): today's guess of who goes, and their one lock-in of the baddies. Private. */
  ghostGuess?: { day: number; player: string } | null;
  ghostLock?: string[] | null;
  /** Ghost points so far, shown only on the final screen as Best ghost. They never touch who wins. */
  ghostPoints?: number;
  /** Night messages to and from this phone. Private: never in public state. */
  inbox?: Whisper[];
  sent?: Whisper[];
}

/** Can this setting be played and won? Blocks what cannot work, with the reason in the theme's words. */
export function checkSettings(n: number, s: MurderSettings): { ok: boolean; reason?: string } {
  const w = themeOf(s.theme);
  if (n < MIN_PLAYERS) return { ok: false, reason: `Needs ${MIN_PLAYERS} players` };
  if (n > MAX_PLAYERS) return { ok: false, reason: `Up to ${MAX_PLAYERS} players` };
  if (s.murderers < 1) return { ok: false, reason: `Needs at least 1 ${cap(w.bad)}` };
  if (s.targets < 1) return { ok: false, reason: "Needs at least 1 to frame" };
  const guests = n - s.murderers;
  if (guests <= s.murderers) return { ok: false, reason: `Too many ${cap(w.bads)} for ${n} players` };
  if (s.targets > guests - 1) return { ok: false, reason: `Too many to frame for ${n} players` };
  return { ok: true };
}

/**
 * How lopsided a setting is, for the seesaw: 0 is even, above 0 suits the murderers, below 0 the
 * guests. A straight-line fit (in log odds) through the 22 Nov simulation's results for patient
 * murderers (claude/ashworth-hall-rebuild-v0.md: 6 players 1 and 1, 62%; 8 with 2 and 2, 52%; 9 with
 * 2 and 2, 41%; 12 with 3 and 3, 24%; 9 with 1 and 4, 3%), plus its results for Blackmail, no kills
 * and a kill every night. An ESTIMATE from computer players: to be tuned from logged games. Silence,
 * guarding and the guests' cards moved the simulation little or were never measured, so they do not tilt it.
 */
export function balanceOf(n: number, s: MurderSettings): number {
  let x = 2.6 - 0.44 * n + 1.39 * s.murderers - 0.86 * s.targets;
  if (s.cards.blackmail) x += 0.32;
  if (!s.cards.kill || s.killsEach < 1) x -= 0.61;
  else x += Math.min(0.9, 0.45 * (s.killsEach - 1));
  // Far outside what was simulated the line cannot be trusted; these two were already called very hard.
  if (s.targets > 2 * s.murderers) x = Math.min(x, -2.5);
  else if (s.murderers * 3 > n) x = Math.max(x, 2.5);
  return Math.max(-3, Math.min(3, x));
}

export function balanceLabel(x: number, theme: ThemeKey): string {
  const w = themeOf(theme);
  if (x <= -2) return `Very hard for the ${cap(w.bads)}`;
  if (x < -1) return `Hard for the ${cap(w.bads)}`;
  if (x <= 1) return "Fair fight";
  if (x < 2) return `Hard for the ${cap(w.goods)}`;
  return `Very hard for the ${cap(w.goods)}`;
}

/** Quick start presets by players in the room (CEO seat, claude/framed-ux-brief-v1.md). 5 to 6:
 * 1 baddie, frames 1, Kill and Silence, Guarding on. 7 and up: 2 baddies, frame 2, Kill,
 * Silence and Blackmail, the Pardon. A family's first game is Kill and Silence only, with no guest
 * card, at any size. To be tuned from logged results. */
export function defaultSettings(n: number, first = false): MurderSettings {
  if (n <= 6) {
    return { theme: "manor", murderers: 1, targets: 1, killsEach: 1, cards: { kill: true, silence: true, blackmail: false, pardon: false, showdown: false, guard: true } };
  }
  // 11 and 12 players: 3 baddies framing 2, which the estimate puts near even (CEO seat, 25 Dec).
  const murderers = n >= 11 ? 3 : 2;
  return { theme: "manor", murderers, targets: 2, killsEach: 1, cards: { kill: true, silence: true, blackmail: !first, pardon: !first, showdown: false, guard: false } };
}

/** The settings as chips: "1 Murderer", "Frames 1", "1 murder", "Silence", "Guarding". */
export function settingChips(s: MurderSettings): string[] {
  const w = themeOf(s.theme);
  const many = s.murderers > 1;
  const out = [`${s.murderers} ${cap(many ? w.bads : w.bad)}`, `${many ? "Frame" : "Frames"} ${s.targets}`];
  if (s.cards.kill && s.killsEach > 0) out.push(`${s.killsEach} ${s.killsEach === 1 ? w.killOne : w.killMany}${many ? " each" : ""}`);
  if (s.cards.silence) out.push(w.silence);
  if (s.cards.blackmail) out.push(w.blackmail);
  if (s.cards.guard) out.push(w.guardChip);
  if (s.cards.pardon) out.push(w.pardon);
  if (s.cards.showdown) out.push(w.showdown);
  return out;
}

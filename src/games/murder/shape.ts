// Murder at Ashworth Hall, rebuilt 22 Nov 2026 as a hidden-murderer game the
// players drive (Joshua, 22 Nov: "The aim of the game is to frame someone").
// Rules are in claude/ashworth-hall-rebuild-v0.md. Copy is a tech lead draft
// for the CEO seat to rewrite.

import type { ThemeKey } from "./themes";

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
  { text: "I'm a Guest. Honest.", about: false },
  { text: "Who do you think it is?", about: false },
  { text: "Shh. Act normal.", about: false },
];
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
  endReveal: { murderers: string[]; targets: string[]; ghosts?: Record<string, number> } | null;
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

/** Plain rules check for the host's settings. Blocks what cannot work, warns on what is lopsided. */
export function checkSettings(n: number, s: MurderSettings): { ok: boolean; reason?: string; warning?: string } {
  if (n < MIN_PLAYERS) return { ok: false, reason: `Needs ${MIN_PLAYERS} players` };
  if (n > MAX_PLAYERS) return { ok: false, reason: `Up to ${MAX_PLAYERS} players` };
  if (s.murderers < 1) return { ok: false, reason: "Needs at least 1 murderer" };
  if (s.targets < 1) return { ok: false, reason: "Needs at least 1 target" };
  const guests = n - s.murderers;
  if (guests <= s.murderers) return { ok: false, reason: "Too many murderers for this many players" };
  if (s.targets > guests - 1) return { ok: false, reason: "Too many targets for this many guests" };
  // Warnings from the 22 Nov simulation: lopsided settings, still playable.
  if (s.targets > 2 * s.murderers) return { ok: true, warning: "Very hard for the murderers" };
  if (s.murderers * 3 > n) return { ok: true, warning: "Very hard for the guests" };
  return { ok: true };
}

/** Quick start presets by players in the room (CEO seat, claude/framed-ux-brief-v1.md). 5 to 6:
 * 1 baddie, frames 1, Kill and Silence, Guarding on. 7 and up: 2 baddies, frame 2, Kill,
 * Silence and Blackmail, the Pardon. To be tuned from logged results. */
export function defaultSettings(n: number): MurderSettings {
  if (n <= 6) {
    return { theme: "manor", murderers: 1, targets: 1, killsEach: 1, cards: { kill: true, silence: true, blackmail: false, pardon: false, showdown: false, guard: true } };
  }
  return { theme: "manor", murderers: 2, targets: 2, killsEach: 1, cards: { kill: true, silence: true, blackmail: true, pardon: true, showdown: false, guard: false } };
}

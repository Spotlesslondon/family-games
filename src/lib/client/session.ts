"use client";

// Browser-side session. The rules (renew before expiry, one renewal at a time,
// blips are not sign-outs, sign-out beats renewal) live in session-store.ts
// and are tested there.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createSessionStore, SessionUnavailable, type ClientSession } from "./session-store";

export { SessionUnavailable, type ClientSession };

// Serialise renewals across tabs on the same phone, where the browser allows it.
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  return locks ? (locks.request("asher-session-renew", fn) as Promise<T>) : fn();
}

const store = createSessionStore({
  fetchSession: () => fetch("/api/auth/session", { method: "POST" }),
  now: () => Date.now(),
  withLock,
});

/** The signed-in member's session, renewed if needed. Null when signed out; throws SessionUnavailable on a blip. */
export const loadSession = (): Promise<ClientSession | null> => store.load();

/** A current access token for a request to our own server. */
export const currentToken = (): Promise<string | null> => store.token();

/** The token in memory right now, for sends that cannot wait (the page being hidden). */
export const cachedToken = (): string | null => store.cachedToken();

/** Drop the in-memory session. Call on sign-in and sign-out so a shared phone never shows the last person. */
export const forgetSession = (): void => store.forget();

// A phone that joined by link remembers which night, so that when the night
// ends (or the host removes it) the screen can say so instead of asking a
// guest for a family code they never had.
const SEAT_KEY = "asher-seat-room";

export function rememberSeat(roomId: string): void {
  try {
    localStorage.setItem(SEAT_KEY, roomId);
  } catch {}
}

export function wasSeatIn(roomId: string): boolean {
  try {
    return localStorage.getItem(SEAT_KEY) === roomId;
  } catch {
    return false;
  }
}

export function forgetSeat(): void {
  try {
    localStorage.removeItem(SEAT_KEY);
  } catch {}
}

/**
 * A new anonymous Supabase session made by this phone, for joining a night by
 * link. Its refresh token goes straight to our server, which keeps it in the
 * HttpOnly cookie; nothing is stored in the browser.
 */
export async function newPhoneSession(): Promise<string | null> {
  const auth = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL as string,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY as string,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
  ).auth;
  const { data, error } = await auth.signInAnonymously().catch(() => ({ data: null, error: true }));
  if (error || !data?.session) return null;
  return data.session.refresh_token;
}

let client: SupabaseClient | null = null;

/**
 * The one Supabase client for this page. It reads as the signed-in member,
 * through row level security, and asks the store for a current token on every
 * request and every live-update heartbeat, so it never runs on an expired one.
 */
export function memberClient(): SupabaseClient {
  if (!client) {
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY as string,
      {
        accessToken: async () => (await store.token().catch(() => store.cachedToken())) ?? null,
        // A stalled database fails a read in seconds; the next change notice or reconnect reads again.
        global: {
          fetch: (input, init) => {
            const limit = AbortSignal.timeout(10_000);
            const signal = init?.signal && "any" in AbortSignal ? AbortSignal.any([init.signal, limit]) : limit;
            return fetch(input, { ...init, signal });
          },
        },
      }
    );
  }
  return client;
}

/**
 * POST to our own API as the signed-in member, with a current token. If the
 * server says the token is no good, renew once and retry.
 */
/**
 * A phone reports trouble to the night's log (an error, a lost realtime feed,
 * a tap that failed) so it can be read back afterwards. Never throws, never
 * waits, and sends at most one report every three seconds.
 */
let lastReport = 0;
export function reportTrouble(roomId: string, kind: "error" | "realtime" | "tap_failed" | "offline" | "note", detail: string): void {
  const now = Date.now();
  if (now - lastReport < 3000) return;
  lastReport = now;
  postAsMember("/api/log", { roomId, kind, detail: detail.slice(0, 300) }, { keepalive: true }).catch(() => {});
}

export async function postAsMember(path: string, body: unknown, init?: { keepalive?: boolean }): Promise<Response> {
  const send = async (token: string | null) => {
    // A tap that hangs on a bad connection gives up after 12 seconds, so its
    // button comes back instead of staying greyed out (2 Nov, Vote now).
    // AbortController and setTimeout, not AbortSignal.timeout: that one is
    // missing on iPhones that stopped at iOS 15, where it would fail every tap.
    const controller = init?.keepalive ? null : new AbortController();
    const timer = controller ? setTimeout(() => controller.abort(), 12_000) : null;
    try {
      return await fetch(path, {
        method: "POST",
        keepalive: init?.keepalive,
        signal: controller?.signal,
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(body ?? {}),
      });
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
  if (init?.keepalive) return send(store.cachedToken());
  const res = await send(await store.token());
  if (res.status !== 401) return reloadIfStale(res);
  store.invalidate();
  return reloadIfStale(await send(await store.token()));
}

/**
 * A phone that loaded the app before a deploy keeps the old screens while the
 * server moves on; the old code cannot show the new phases (Joshua's phone,
 * 20 Nov 22:47). Every API answer names the server's build; when it is not the
 * one this page was built from, reload once. Sign-in is in cookies and the
 * game is on the server, so nothing is lost.
 */
function reloadIfStale(res: Response): Response {
  const server = res.headers.get("x-asher-build");
  const mine = process.env.NEXT_PUBLIC_BUILD;
  if (!server || !mine || server === mine || typeof window === "undefined") return res;
  const key = "asher-reloaded-for";
  if (window.sessionStorage.getItem(key) === server) return res; // already tried once for this build
  window.sessionStorage.setItem(key, server);
  window.location.reload();
  return res;
}

export const AVATAR_COLOURS = ["#FFC93C", "#8FA8FF", "#6FD3B7", "#FF7A66", "#E3A6F2"];

/**
 * A person's colour, worked out from their id, so it is the same on every
 * phone and on the TV whatever order each screen lists people in.
 */
export function avatarColour(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLOURS[h % AVATAR_COLOURS.length];
}

export function initial(name: string): string {
  return name.trim().charAt(0).toUpperCase();
}

const MESSAGES: Record<string, string> = {
  invalid_family_name: "Give your family a name.",
  invalid_name: "Type a name, up to 40 letters.",
  invalid_date_of_birth: "Pick a date of birth.",
  invalid_pin: "A PIN is four numbers.",
  invalid_family_code: "A family code is six letters. A game night code is six numbers.",
  family_not_found: "No family has that code. Check the letters and try again.",
  wrong_pin: "That PIN is not right.",
  locked: "Too many tries. Wait 15 minutes, or ask the family owner.",
  name_taken: "Someone here already has that name. Try adding an initial.",
  owner_only: "Only the family owner can add people.",
  not_signed_in: "Please sign in again.",
  grown_ups_host: "Only a grown-up can start a game night.",
  room_not_found: "That game night has ended.",
  game_in_progress: "A game is already running. Wait for the next one.",
  avatar_taken: "Someone else has that one. Pick another.",
  not_in_room: "You are not in this game night.",
  busy_try_again: "Lots happening at once. Try again.",
  offline: "Could not reach Asher Games. Check your connection and try again.",
  too_many_requests: "Too many tries from this Wi-Fi. Wait a few minutes and try again.",
  server_busy: "Asher Games is busy. Try again in a moment.",
  invalid_join_code: "A game night code is six numbers.",
  night_not_found: "This game night is not taking players. Ask the host for the link again.",
  invalid_age_band: "Pick an age.",
  not_on_the_list: "That name is not on tonight's list.",
  already_seated: "This phone is already in tonight's game as someone else.",
  host_only: "Only the host can do that.",
  cannot_remove_self: "The host cannot remove themselves.",
  seat_ended: "You are no longer in this game night.",
  phone_session_needed: "Could not set up this phone. Try again.",
  screens_only_watch: "The TV shows the game. Play on your phone.",
  screen_failed: "Could not set up the TV. Try again.",
  too_few_players: "Not enough players have the app open for this game.",
  wrong_round: "That question has gone. Here is the next one.",
  chat_off: "The host has turned chat off.",
  forecast_running: "A Forecast is already running tonight.",
  no_forecast: "There is no Forecast running.",
  card_not_found: "That card has gone.",
  card_closed: "That card has already been settled.",
  not_the_fixer: "Only the Fixer can touch the machine.",
  unknown_suspect: "That suspect is not in this case.",
  self_vote: "You cannot vote for yourself.",
  bad_settings: "Those settings do not work for this many players.",
  blackmailed: "You are blackmailed. You must vote as you were told.",
  not_card_holder: "Only the card holder can do that.",
  waiting_for_pass: "The card has to be handed on first.",
  cannot_kill_target: "You cannot kill a guest you have to frame.",
  no_kills_left: "You have no kills left.",
  card_off: "That card is not in this game.",
  ghosts_only: "Only Ghosts can do that.",
  already_locked: "You've already locked in your guess.",
  cannot_pick_self: "You can't pick yourself for that.",
  cannot_kill_partner: "You can't pick your partner for that.",
  night_only: "Messages can only be sent at night.",
  too_many_messages: "That is enough messages for tonight.",
  unknown_player: "That player is not in this game.",
  no_votes: "Nobody has voted yet.",
  proposal_changed: "Someone named a different suspect. Look again and agree to that one.",
  not_in_game: "You are watching this one.",
  unknown_part: "That part is not on this machine.",
  self_call: "You cannot call yourself. Pick someone else.",
  bad_call: "That call did not go through. Please tap it again.",
  chat_quick_only: "Chat is quick replies only tonight.",
  chat_empty: "Type something first.",
  chat_too_long: "That is too long. Keep it under 120 letters.",
  chat_link: "Links cannot be sent in chat.",
  chat_contact: "Phone numbers and email addresses cannot be sent in chat.",
  chat_word: "That word is not allowed in chat.",
  chat_slow_down: "Slow down a little.",
  bad_choice: "That answer did not go through. Please tap it again.",
  not_playing: "You joined after this game started. You can play the next one.",
  no_question: "Your question has not arrived yet. Please wait a moment.",
  too_many_players: "That is more players than this game takes.",
  not_your_turn: "It is someone else's turn.",
  cannot_vote_for_self: "You cannot vote for yourself.",
  not_a_candidate: "In the run-off, vote for one of the tied players.",
  no_votes_yet: "Nobody has voted yet.",
  empty_guess: "Type your guess.",
  empty_clue: "Type one word.",
  clue_too_long: "That word is too long. Try a shorter one.",
  one_word_only: "Just one word, no spaces.",
  clue_not_allowed: "That is your own word. Try another.",
  clue_already_said: "Someone has said that already. Try another word.",
  clues_are_spoken: "Clues are said out loud in this game.",
  type_your_clue: "Type your word, then tap Send.",
  you_are_out: "You are out, so you watch this round.",
  wrong_phase: "The game has moved on.",
  not_a_participant: "This game started without you. You can join the next one.",
  no_game_running: "No game is running.",
  invalid_list_name: "Give the list a name, up to 40 letters.",
  list_name_taken: "You already have a list with that name.",
  too_many_lists: "That is the most lists you can keep. Delete one first.",
  list_full: "That list is full (30 people).",
  list_not_found: "That list has gone. It may have been deleted on another phone.",
  person_not_found: "That person has gone. They may have been removed on another phone.",
};

export function message(code: string | undefined, extra?: { attemptsLeft?: number }): string {
  if (code === "wrong_pin" && typeof extra?.attemptsLeft === "number") {
    return `That PIN is not right. ${extra.attemptsLeft} ${extra.attemptsLeft === 1 ? "try" : "tries"} left.`;
  }
  return (code && MESSAGES[code]) || "Something went wrong. Please try again.";
}

// Server-side Supabase client using the project's secret key (sb_secret_...).
// Bypasses row level security, so it is only ever created inside Route
// Handlers and never reaches the browser bundle. The legacy service_role key
// is deliberately not used.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cached: SupabaseClient | null = null;

export const DB_TIMEOUT_MS = 8000;

/** fetch with a time limit: the call is abandoned after ms, as if the network had dropped. */
export function timedFetch(ms: number): typeof fetch {
  return (input, init) => {
    const limit = AbortSignal.timeout(ms);
    const signal = init?.signal ? AbortSignal.any([init.signal, limit]) : limit;
    return fetch(input, { ...init, signal });
  };
}

/** Did a database call fail because it ran out of time (or the network dropped)? */
export function timedOut(error: { message?: string; name?: string } | null | undefined): boolean {
  if (!error) return false;
  const text = `${error.name ?? ""} ${error.message ?? ""}`;
  return /abort|timeout|timed out|fetch failed/i.test(text);
}

export function serviceClient(): SupabaseClient {
  if (cached) return cached;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL and SUPABASE_SECRET_KEY must be set");
  }
  cached = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    // A stalled database must fail a tap in seconds, not hold it for Vercel's
    // five-minute limit (25 Dec: every phone froze for 5 minutes).
    global: { fetch: timedFetch(DB_TIMEOUT_MS) },
  });
  return cached;
}

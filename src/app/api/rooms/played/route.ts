// POST /api/rooms/played: { roomId, game }. Has this family ever finished this game? Framed
// deals simpler rules, and shows How to play, the first time a family plays it. Says yes or no only.

import { bearer, errorResponse, readJson } from "@/lib/auth/http";
import { AuthError, caller } from "@/lib/auth/service";
import { serviceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const token = bearer(request);
    if (!token) throw new AuthError("not_signed_in", 401);
    const body = await readJson(request);
    if (typeof body.roomId !== "string" || typeof body.game !== "string") throw new AuthError("invalid_request", 400);
    const who = await caller(token);
    if (who.kind === "screen") throw new AuthError("screens_only_watch", 403);
    if (who.kind === "seat" && who.roomId !== body.roomId) throw new AuthError("room_not_found", 404);
    const { data, error } = await serviceClient()
      .from("game_events")
      .select("id")
      .eq("family_id", who.family_id)
      .eq("event_type", "game_completed")
      .eq("payload->>game", body.game)
      .limit(1);
    if (error) throw new AuthError("server_busy", 503, { reason: error.message });
    return Response.json({ ok: true, played: (data ?? []).length > 0 });
  } catch (err) {
    return errorResponse(err);
  }
}

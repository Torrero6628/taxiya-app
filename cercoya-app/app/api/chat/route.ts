import { rateLimit } from "@/lib/rate-limit";
import { isQuickCode, validPoint } from "@/lib/ride-requests";
import { TRIP_ID, tripFail, tripUser } from "@/lib/trip-access";
import { NextResponse } from "next/server";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
type Access = { userId: string; supabaseUrl: string; headers: Record<string, string> };
type Room = { trip_id: string | null; reservation_id: string | null; is_open: boolean };

/** Only the passenger and the driver of this very ride (or booking) get a room. */
async function room(access: Access, trip: string | null, reservation: string | null): Promise<Room | null> {
  if (!(trip ? TRIP_ID.test(trip) : reservation && TRIP_ID.test(reservation))) return null;
  const response = await fetch(access.supabaseUrl + "/rest/v1/rpc/ride_chat_access", { method: "POST", headers: access.headers, cache: "no-store", body: JSON.stringify({ p_user_id: access.userId, p_trip_id: trip || null, p_reservation_id: trip ? null : reservation }) });
  if (!response.ok) throw new Error("access");
  return (await response.json() as Room[])[0] || null;
}

export async function GET(request: Request) {
  const limited = rateLimit(request, "chat-read", 90, 60000);
  if (limited) return limited;
  try {
    const access = await tripUser(request);
    if ("failure" in access) return access.failure;
    const query = new URL(request.url).searchParams;
    const place = await room(access, query.get("trip_id"), query.get("reservation_id"));
    if (!place) return tripFail("Chat not found.", 404);
    // A ride made from a booking keeps what was written before the day.
    const where = [place.trip_id && "trip_id.eq." + place.trip_id, place.reservation_id && "reservation_id.eq." + place.reservation_id].filter(Boolean).join(",");
    const response = await fetch(access.supabaseUrl + "/rest/v1/ride_messages?select=id,sender_id,kind,body,latitude,longitude,created_at&or=(" + where + ")&order=id.desc&limit=100", { headers: access.headers, cache: "no-store" });
    if (!response.ok) throw new Error("read");
    const rows = await response.json() as Array<{ id: number; sender_id: string; kind: string; body: string | null; latitude: number | null; longitude: number | null; created_at: string }>;
    return json({ open: place.is_open, messages: rows.reverse().map(({ sender_id, ...row }) => ({ ...row, mine: sender_id === access.userId })) });
  } catch { return tripFail("Could not load the chat.", 502); }
}

export async function POST(request: Request) {
  const limited = rateLimit(request, "chat-write", 30, 60000);
  if (limited) return limited;
  try {
    const access = await tripUser(request);
    if ("failure" in access) return access.failure;
    const body = await request.json().catch(() => ({})) as { trip_id?: string; reservation_id?: string; kind?: string; body?: string; latitude?: number; longitude?: number };
    const text = typeof body.body === "string" ? body.body.trim() : "";
    const valid = body.kind === "text" ? text.length > 0 && text.length <= 500 : body.kind === "quick" ? isQuickCode(text) : body.kind === "place" ? validPoint(body.latitude, body.longitude) : false;
    if (!valid) return tripFail("Invalid message.", 400);
    const place = await room(access, body.trip_id || null, body.reservation_id || null);
    if (!place) return tripFail("Chat not found.", 404);
    if (!place.is_open) return tripFail("This chat is closed.", 409);
    const response = await fetch(access.supabaseUrl + "/rest/v1/ride_messages", {
      method: "POST", headers: { ...access.headers, Prefer: "return=minimal" }, cache: "no-store",
      body: JSON.stringify({ trip_id: place.trip_id, reservation_id: place.trip_id ? null : place.reservation_id, sender_id: access.userId, kind: body.kind, body: body.kind === "place" ? null : text, latitude: body.kind === "place" ? body.latitude : null, longitude: body.kind === "place" ? body.longitude : null }),
    });
    if (!response.ok) throw new Error("write");
    return json({ ok: true });
  } catch { return tripFail("The message was not sent.", 502); }
}

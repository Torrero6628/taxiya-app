import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const COOKIE_OPTIONS = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
}

async function passengerSession() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const jar = await cookies();
  let access = jar.get("taxiya_access")?.value || "";
  const refresh = jar.get("taxiya_refresh")?.value || "";
  if (!access && !refresh) return null;
  let auth = access ? await fetch(url + "/auth/v1/user", { headers: { apikey: key, Authorization: "Bearer " + access }, cache: "no-store" }) : null;
  if (!auth?.ok && refresh) {
    const renewed = await fetch(url + "/auth/v1/token?grant_type=refresh_token", { method: "POST", headers: { "Content-Type": "application/json", apikey: key }, body: JSON.stringify({ refresh_token: refresh }), cache: "no-store" });
    const data = await renewed.json().catch(() => null) as { access_token?: string; refresh_token?: string; expires_in?: number } | null;
    if (!renewed.ok || !data?.access_token || !data.refresh_token) return null;
    access = data.access_token;
    jar.set("taxiya_access", access, { ...COOKIE_OPTIONS, maxAge: Math.min(data.expires_in || 3600, 3600) });
    jar.set("taxiya_refresh", data.refresh_token, { ...COOKIE_OPTIONS, maxAge: 2592000 });
    auth = await fetch(url + "/auth/v1/user", { headers: { apikey: key, Authorization: "Bearer " + access }, cache: "no-store" });
  }
  if (!auth?.ok) return null;
  const user = await auth.json().catch(() => null) as { id?: string } | null;
  if (!user?.id) return null;
  const roleResponse = await fetch(url + "/rest/v1/profiles?select=role&id=eq." + encodeURIComponent(user.id) + "&limit=1", { headers: { apikey: key, Authorization: "Bearer " + access }, cache: "no-store" });
  if (!roleResponse.ok) return null;
  const profiles = await roleResponse.json().catch(() => []);
  if (!Array.isArray(profiles) || profiles[0]?.role !== "passenger") return null;
  return { url, key, access, userId: user.id };
}

export async function GET() {
  const session = await passengerSession();
  if (!session) return fail("Authentication required.", 401);
  const headers = { apikey: session.key, Authorization: "Bearer " + session.access };
  const query = new URLSearchParams({
    select: "id,service_type,pickup_address,destination_address,status,requested_at,driver_latitude,driver_longitude,driver_location_updated_at,final_fare_cents",
    passenger_id: "eq." + session.userId, order: "requested_at.desc", limit: "50",
  });
  const response = await fetch(session.url + "/rest/v1/trips?" + query, { headers, cache: "no-store" });
  if (!response.ok) return fail("Could not load trips.", 502);
  const trips = await response.json().catch(() => null);
  if (!Array.isArray(trips)) return fail("Invalid trips response.", 502);
  if (!trips.length) return NextResponse.json({ trips: [], rated_trip_ids: [] });
  const ids = "in.(" + trips.map((trip: { id: string }) => trip.id).join(",") + ")";
  const [paymentsResponse, ratingsResponse] = await Promise.all([
    fetch(session.url + "/rest/v1/trip_payments?" + new URLSearchParams({ select: "trip_id,payment_status", passenger_id: "eq." + session.userId, trip_id: ids }), { headers, cache: "no-store" }),
    fetch(session.url + "/rest/v1/trip_ratings?" + new URLSearchParams({ select: "trip_id", passenger_id: "eq." + session.userId, trip_id: ids }), { headers, cache: "no-store" }),
  ]);
  if (!paymentsResponse.ok || !ratingsResponse.ok) return fail("Could not load trip payment or rating status.", 502);
  const payments = await paymentsResponse.json() as Array<{ trip_id: string; payment_status: string }>;
  const ratings = await ratingsResponse.json() as Array<{ trip_id: string }>;
  const paymentByTrip = new Map(payments.map((row) => [row.trip_id, row.payment_status]));
  return NextResponse.json({
    trips: trips.map((trip: { id: string }) => ({ ...trip, payment_status: paymentByTrip.get(trip.id) || null })),
    rated_trip_ids: ratings.map((row) => row.trip_id),
  });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Invalid request origin.", 403);
  const session = await passengerSession();
  if (!session) return fail("Authentication required.", 401);
  const body = await request.json().catch(() => null) as { trip_id?: string; stars?: number; comment?: string | null } | null;
  const tripId = typeof body?.trip_id === "string" ? body.trip_id : "";
  const stars = body?.stars;
  const comment = typeof body?.comment === "string" ? body.comment.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(tripId) || !Number.isInteger(stars) || (stars as number) < 1 || (stars as number) > 5 || comment.length > 1000) {
    return fail("Invalid trip rating.", 400);
  }
  const response = await fetch(session.url + "/rest/v1/trip_ratings", {
    method: "POST",
    headers: { apikey: session.key, Authorization: "Bearer " + session.access, "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({ trip_id: tripId, stars, comment: comment || null }), cache: "no-store",
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null) as { message?: string; code?: string } | null;
    if (response.status === 409 || error?.code === "23505") return fail("This trip has already been rated.", 409);
    if (response.status === 400 || response.status === 403) return fail(error?.message || "Only your completed trip can be rated.", 403);
    return fail("Could not save trip rating.", 502);
  }
  return NextResponse.json({ rated: true }, { status: 201 });
}

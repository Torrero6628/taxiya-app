import { randomUUID } from "node:crypto";
import { rateLimit } from "@/lib/rate-limit";
import { TRIP_ID, tripFail, tripUser } from "@/lib/trip-access";
import { NextResponse } from "next/server";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX = 4 * 1024 * 1024;

/** Looks at the first bytes: a renamed file is not a photo. */
function isPhoto(bytes: Uint8Array, type: string) {
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8;
  if (type === "image/png") return bytes[0] === 0x89 && bytes[1] === 0x50;
  return String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
}

// The passenger writes what the taximeter showed and sends its photo, so a lower amount entered by the driver is seen.
export async function POST(request: Request) {
  const limited = rateLimit(request, "fare-check", 10, 60000);
  if (limited) return limited;
  try {
    const access = await tripUser(request);
    if ("failure" in access) return access.failure;
    const form = await request.formData();
    const tripId = String(form.get("trip_id") || ""), amount = Number(form.get("amount_cents")), photo = form.get("photo");
    if (!TRIP_ID.test(tripId) || !Number.isInteger(amount) || amount < 100 || amount > 100000) return tripFail("Enter the amount on the taximeter.", 400);
    const rest = (path: string, init: RequestInit = {}) => fetch(access.supabaseUrl + path, { ...init, headers: { ...access.headers, ...(init.headers as Record<string, string> || {}) }, cache: "no-store" });
    const found = await rest("/rest/v1/trips?select=status&id=eq." + tripId + "&passenger_id=eq." + encodeURIComponent(access.userId));
    const trip = found.ok ? (await found.json() as Array<{ status: string }>)[0] : null;
    if (!trip) return tripFail("Trip not found.", 404);
    if (trip.status !== "in_progress" && trip.status !== "completed") return tripFail("The ride has not started yet.", 409);
    let path: string | null = null;
    if (photo instanceof File && photo.size > 0) {
      if (!TYPES[photo.type] || photo.size > MAX) return tripFail("Send a photo up to 4 MB.", 400);
      const bytes = new Uint8Array(await photo.arrayBuffer());
      if (!isPhoto(bytes, photo.type)) return tripFail("Send a photo up to 4 MB.", 400);
      path = tripId + "/" + randomUUID() + "." + TYPES[photo.type];
      const upload = await rest("/storage/v1/object/fare-photos/" + path, { method: "POST", headers: { "Content-Type": photo.type, "x-upsert": "false" }, body: new Blob([bytes], { type: photo.type }) });
      if (!upload.ok) return tripFail("The photo was not saved. Try again.", 502);
    }
    const saved = await rest("/rest/v1/trip_fare_checks", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify({ trip_id: tripId, passenger_id: access.userId, amount_cents: amount, photo_path: path }) });
    const row = saved.ok ? (await saved.json() as unknown[])[0] : null;
    // A second try never replaces the first note; its photo is not kept.
    if (!row && path) await rest("/storage/v1/object/fare-photos", { method: "DELETE", body: JSON.stringify({ prefixes: [path] }) }).catch(() => undefined);
    if (!saved.ok) return tripFail("The amount was not saved. Try again.", 502);
    return NextResponse.json({ saved: true }, { headers: { "Cache-Control": "no-store" } });
  } catch { return tripFail("The amount was not saved. Try again.", 500); }
}

/** Rides that already have the passenger's note. */
export async function GET(request: Request) {
  const limited = rateLimit(request, "fare-check-read", 60, 60000);
  if (limited) return limited;
  try {
    const access = await tripUser(request);
    if ("failure" in access) return access.failure;
    const response = await fetch(access.supabaseUrl + "/rest/v1/trip_fare_checks?select=trip_id&order=created_at.desc&limit=100&passenger_id=eq." + encodeURIComponent(access.userId), { headers: access.headers, cache: "no-store" });
    if (!response.ok) throw new Error("read");
    return NextResponse.json({ done: (await response.json() as Array<{ trip_id: string }>).map((row) => row.trip_id) }, { headers: { "Cache-Control": "no-store" } });
  } catch { return tripFail("Could not load.", 502); }
}

import { rateLimit } from "@/lib/rate-limit";
import { bookingFields, databaseCode } from "@/lib/ride-requests";
import { TRIP_ID, tripFail, tripUser } from "@/lib/trip-access";
import { NextResponse } from "next/server";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const FIELDS = "id,passenger_id,driver_id,vehicle_id,trip_id,status,pickup_at,time_zone,pickup_address,destination_address,pickup_province,payment_method,released_at,updated_at";
type Row = { id: string; passenger_id: string; driver_id: string | null; vehicle_id: string | null; trip_id: string | null; status: string; pickup_at: string; time_zone: string; pickup_address: string; destination_address: string; pickup_province: string; payment_method: string; released_at: string | null; updated_at: string };
const first = (value: unknown) => String(value || "").trim().split(/\s+/)[0]?.slice(0, 40) || null;

/** Passenger: own bookings. Driver: free bookings of the province and the ones already taken. */
export async function GET(request: Request) {
  const limited = rateLimit(request, "reservations-read", 60, 60000);
  if (limited) return limited;
  try {
    const access = await tripUser(request);
    if ("failure" in access) return access.failure;
    const read = async <T,>(path: string) => {
      const response = await fetch(access.supabaseUrl + "/rest/v1/" + path, { headers: access.headers, cache: "no-store" });
      if (!response.ok) throw new Error("read");
      return await response.json() as T[];
    };
    const me = encodeURIComponent(access.userId);
    const profile = (await read<{ role: string }>("profiles?select=role&id=eq." + me))[0];
    if (!profile) return tripFail("Profile not found.", 404);
    const dayAgo = encodeURIComponent(new Date(Date.now() - 86_400_000).toISOString());

    if (profile.role === "driver") {
      const vehicles = await read<{ service_province: string }>("vehicles?select=service_province&verification_status=eq.approved&service_type=eq.taxi&driver_id=eq." + me);
      if (vehicles.length === 0) return json({ role: "driver", open: [], mine: [] });
      const provinces = [...new Set(vehicles.map((v) => v.service_province))].map((name) => "\"" + name.replace(/["\\]/g, "") + "\"").join(",");
      const [open, mine] = await Promise.all([
        read<Row>("trip_reservations?select=" + FIELDS + "&status=eq.open&pickup_at=gt." + encodeURIComponent(new Date().toISOString()) + "&pickup_province=in.(" + encodeURIComponent(provinces) + ")&order=pickup_at.asc&limit=30"),
        read<Row>("trip_reservations?select=" + FIELDS + "&driver_id=eq." + me + "&or=(status.eq.taken,and(status.eq.cancelled,updated_at.gt." + dayAgo + "))&order=pickup_at.asc&limit=30"),
      ]);
      const names = mine.length ? await read<{ id: string; full_name: string }>("profiles?select=id,full_name&id=in.(" + [...new Set(mine.map((r) => r.passenger_id))].join(",") + ")") : [];
      const show = (r: Row, own: boolean) => ({ id: r.id, status: r.status, pickup_at: r.pickup_at, time_zone: r.time_zone, pickup: r.pickup_address, destination: r.destination_address, payment: r.payment_method, person: own ? first(names.find((n) => n.id === r.passenger_id)?.full_name) : null });
      return json({ role: "driver", open: open.map((r) => show(r, false)), mine: mine.map((r) => show(r, true)) });
    }

    const mine = await read<Row>("trip_reservations?select=" + FIELDS + "&passenger_id=eq." + me + "&or=(status.in.(open,taken),and(status.eq.expired,updated_at.gt." + dayAgo + "))&order=pickup_at.asc&limit=30");
    const drivers = [...new Set(mine.flatMap((r) => r.driver_id || []))], cars = [...new Set(mine.flatMap((r) => r.vehicle_id || []))];
    const [people, vehicles] = await Promise.all([
      drivers.length ? read<{ id: string; full_name: string }>("profiles?select=id,full_name&id=in.(" + drivers.join(",") + ")") : [],
      cars.length ? read<{ id: string; make: string; model: string; plate_number: string }>("vehicles?select=id,make,model,plate_number&id=in.(" + cars.join(",") + ")") : [],
    ]);
    return json({ role: "passenger", open: [], mine: mine.map((r) => {
      const car = vehicles.find((v) => v.id === r.vehicle_id);
      return { id: r.id, status: r.status, pickup_at: r.pickup_at, time_zone: r.time_zone, pickup: r.pickup_address, destination: r.destination_address, payment: r.payment_method, released: r.status === "open" && !!r.released_at,
        person: first(people.find((p) => p.id === r.driver_id)?.full_name), car: car ? car.make + " " + car.model : null, plate: car?.plate_number || null };
    }) });
  } catch { return tripFail("Could not load the bookings.", 502); }
}

export async function POST(request: Request) {
  const limited = rateLimit(request, "reservations-write", 20, 60000);
  if (limited) return limited;
  try {
    const access = await tripUser(request);
    if ("failure" in access) return access.failure;
    const body = await request.json().catch(() => ({})) as Record<string, unknown>;
    if (typeof body.id !== "string" || !TRIP_ID.test(body.id)) return tripFail("Invalid booking.", 400);
    let name: string, args: Record<string, unknown>;
    if (body.action === "create") {
      const fields = bookingFields(body);
      if (!fields) return tripFail("Check the pickup, destination, province and time.", 400);
      name = "create_reservation"; args = { p_passenger_id: access.userId, ...fields };
    } else if (body.action === "cancel" || body.action === "rescue") {
      name = body.action + "_reservation"; args = { p_passenger_id: access.userId };
    } else if (body.action === "take" || body.action === "release" || body.action === "start") {
      name = body.action + "_reservation"; args = { p_driver_id: access.userId };
    } else return tripFail("Unsupported action.", 400);
    const response = await fetch(access.supabaseUrl + "/rest/v1/rpc/" + name, { method: "POST", headers: access.headers, cache: "no-store", body: JSON.stringify({ ...args, p_id: body.id }) });
    if (!response.ok) {
      const failure = await response.json().catch(() => null) as { message?: string } | null;
      const code = databaseCode(failure?.message);
      return json({ error: "The booking could not be changed.", code }, code === "ERROR" ? 502 : 409);
    }
    return json({ ok: true });
  } catch { return tripFail("The booking could not be changed.", 500); }
}

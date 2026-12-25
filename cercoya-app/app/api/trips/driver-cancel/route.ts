import { rateLimit } from "@/lib/rate-limit";
import { TRIP_ID, tripFail, tripUser } from "@/lib/trip-access";
import { NextResponse } from "next/server";

// A driver who cannot do an accepted ride (breakdown, the passenger does not come) must be able to let it go;
// otherwise the ride stays open for ever and the driver receives no more requests. The passenger never pays for this.
export async function POST(request: Request) {
  const limited = rateLimit(request, "trips-driver-cancel", 10, 60000);
  if (limited) return limited;
  try {
    const access = await tripUser(request);
    if ("failure" in access) return access.failure;
    const body = await request.json().catch(() => ({})) as { trip_id?: string };
    if (!body.trip_id || !TRIP_ID.test(body.trip_id)) return tripFail("Invalid trip.", 400);
    const found = await fetch(access.supabaseUrl + "/rest/v1/trips?select=passenger_id,status&id=eq." + encodeURIComponent(body.trip_id) + "&assigned_driver_id=eq." + encodeURIComponent(access.userId), { headers: access.headers, cache: "no-store" });
    if (!found.ok) return tripFail("Trip could not be cancelled.", 502);
    const trip = (await found.json() as Array<{ passenger_id: string; status: string }>)[0];
    if (!trip) return tripFail("Trip not found.", 404);
    if (trip.status !== "accepted" && trip.status !== "driver_arriving") return tripFail("This trip can no longer be cancelled", 409);
    const cancelled = await fetch(access.supabaseUrl + "/rest/v1/rpc/cancel_my_trip_request", {
      method: "POST", headers: access.headers, cache: "no-store",
      body: JSON.stringify({ p_trip_id: body.trip_id, p_passenger_id: trip.passenger_id, p_apply_cancellation_fee: false }),
    });
    const result = cancelled.ok ? await cancelled.json().catch(() => null) as { cancelled?: boolean } | null : null;
    if (!result?.cancelled) return tripFail("Trip could not be cancelled.", 409);
    return NextResponse.json({ cancelled: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return tripFail("Trip could not be cancelled.", 500);
  }
}

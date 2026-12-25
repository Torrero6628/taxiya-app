import { rateLimit } from "@/lib/rate-limit";
import { TRIP_ID, tripFail, tripUser } from "@/lib/trip-access";
import { NextResponse } from "next/server";

const ACTIVE = ["accepted", "driver_arriving", "in_progress"];
const firstName = (value: unknown) => String(value || "").trim().split(/\s+/)[0]?.slice(0, 40) || null;

// Who is on the other side of the current ride: the passenger must recognise the right taxi (name, car, plate, licence),
// the driver must know whom to call out for. Only for the two people of the ride and only while it is active. No phone numbers.
export async function GET(request: Request) {
  const limited = rateLimit(request, "trips-people", 60, 60000);
  if (limited) return limited;
  try {
    const access = await tripUser(request);
    if ("failure" in access) return access.failure;
    const tripId = new URL(request.url).searchParams.get("trip_id") || "";
    if (!TRIP_ID.test(tripId)) return tripFail("Invalid trip.", 400);
    const read = async <T,>(path: string) => {
      const response = await fetch(access.supabaseUrl + "/rest/v1/" + path, { headers: access.headers, cache: "no-store" });
      if (!response.ok) throw new Error("read");
      return (await response.json() as T[])[0];
    };
    const trip = await read<{ passenger_id: string; assigned_driver_id: string | null; assigned_vehicle_id: string | null; status: string }>(
      "trips?select=passenger_id,assigned_driver_id,assigned_vehicle_id,status&id=eq." + encodeURIComponent(tripId));
    if (!trip || (trip.passenger_id !== access.userId && trip.assigned_driver_id !== access.userId)) return tripFail("Trip not found.", 404);
    if (!ACTIVE.includes(trip.status) || !trip.assigned_driver_id) return tripFail("This ride is not active.", 409);

    if (trip.assigned_driver_id === access.userId) {
      const passenger = await read<{ full_name: string | null }>("profiles?select=full_name&id=eq." + encodeURIComponent(trip.passenger_id));
      return NextResponse.json({ passenger: { name: firstName(passenger?.full_name) } }, { headers: { "Cache-Control": "no-store" } });
    }
    const [driver, vehicle] = await Promise.all([
      read<{ full_name: string | null }>("profiles?select=full_name&id=eq." + encodeURIComponent(trip.assigned_driver_id)),
      trip.assigned_vehicle_id
        ? read<{ make: string; model: string; plate_number: string; permit_reference: string | null }>("vehicles?select=make,model,plate_number,permit_reference&id=eq." + encodeURIComponent(trip.assigned_vehicle_id))
        : Promise.resolve(undefined),
    ]);
    return NextResponse.json({
      driver: { name: firstName(driver?.full_name) },
      vehicle: vehicle ? { make: vehicle.make, model: vehicle.model, plate: vehicle.plate_number, licence: vehicle.permit_reference } : null,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return tripFail("Could not load the ride.", 502);
  }
}

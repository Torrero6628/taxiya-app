import { vtcEnabled } from "@/lib/brand";
import { rateLimit } from "@/lib/rate-limit";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { launchProvinces, provinceMapPoints } from "@/lib/spanish-coverage";


type BookingInput = {
  action?: "quote" | "create" | "taxi_create";
  service_type?: string;
  pickup_address?: string;
  destination_address?: string;
  pickup_province?: string;
  pickup_latitude?: number;
  pickup_longitude?: number;
  quote_token?: string;
  request_id?: string;
  payment_method?: string;
  pickup_precise?: boolean;
};

// Passengers pay the driver in the car: by card on the driver's terminal, or in cash.
const PAYMENT_METHODS = new Set(["in_car_card", "in_car_cash"]);
function paymentMethod(value: unknown) {
  return typeof value === "string" && PAYMENT_METHODS.has(value) ? value : value === undefined ? "in_car_card" : null;
}

type QuotePayload = {
  quote_id: string;
  passenger_id: string;
  service_type: "vtc";
  pickup_address: string;
  destination_address: string;
  pickup_province: string;
  pickup_latitude: number;
  pickup_longitude: number;
  destination_latitude: number;
  destination_longitude: number;
  quoted_fare_cents: number;
  distance_meters: number;
  duration_seconds: number;
  expires_at: number;
};

const provinces = new Set<string>(launchProvinces);



const fail = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status });

function sign(value: string, secret: string) {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

function makeToken(payload: QuotePayload, secret: string) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return encoded + "." + sign(encoded, secret);
}

function readToken(token: string, secret: string): QuotePayload | null {
  const [encoded, signature, extra] = token.split(".");
  if (!encoded || !signature || extra) return null;
  const expected = Buffer.from(sign(encoded, secret));
  const supplied = Buffer.from(signature);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as QuotePayload;
    if (payload.service_type !== "vtc" || !payload.quote_id || !payload.passenger_id ||
        !Number.isInteger(payload.quoted_fare_cents) || payload.quoted_fare_cents < 1 ||
        payload.expires_at < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function validCoordinates(lat: unknown, lng: unknown) {
  // Cover all Spanish territory: mainland, Balearic and Canary Islands, Ceuta and Melilla.
  // The province geocoder below performs the authoritative pickup-area check.
  return typeof lat === "number" && Number.isFinite(lat) && lat >= 27 && lat <= 44.5 &&
    typeof lng === "number" && Number.isFinite(lng) && lng >= -18.5 && lng <= 5.5;
}

function normalizeProvince(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase()
    .replace(/^provincia de /, "");
}

function provinceNames(value: string) {
  // "Alacant / Alicante", "Comunidad de Madrid", "Araba/Álava" -> every plain name it contains.
  return value.split("/").map((part) => normalizeProvince(part)
    .replace(/^(comunidad foral de |comunidad de |comunitat |region de |principado de )/, "").trim()).filter(Boolean);
}

function distanceKm(a: [number, number], b: [number, number]) {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLon = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// Last resort when no map service answers: the pickup must be near the chosen province's capital
// (within 120 km, or not much farther than the nearest capital). Catches a wrong province, not a few km.
function verifyPickupProvinceOffline(latitude: number, longitude: number, expectedProvince: string) {
  const here: [number, number] = [latitude, longitude];
  const expected = provinceMapPoints.find((entry) => normalizeProvince(entry.name) === normalizeProvince(expectedProvince));
  if (!expected) return { ok: false as const, status: 422, error: "The selected province does not match the pickup GPS position." };
  const nearest = Math.min(...provinceMapPoints.map((entry) => distanceKm(here, entry.point)));
  const toExpected = distanceKm(here, expected.point);
  if (nearest > 400 || (toExpected > 120 && toExpected > nearest * 1.6)) {
    return { ok: false as const, status: 422, error: "The selected province does not match the pickup GPS position." };
  }
  return { ok: true as const };
}

// Without a Google key, the province is checked against OpenStreetMap (Nominatim), or offline if it does not answer.
async function verifyPickupProvinceWithOsm(latitude: number, longitude: number, expectedProvince: string) {
  const params = new URLSearchParams({ format: "jsonv2", lat: String(latitude), lon: String(longitude), zoom: "8", "accept-language": "es" });
  let response: Response;
  try {
    response = await fetch("https://nominatim.openstreetmap.org/reverse?" + params.toString(), {
      headers: { "User-Agent": "TAXIYA/1.0 (info@taxiya.es)" }, cache: "no-store",
    });
  } catch {
    return verifyPickupProvinceOffline(latitude, longitude, expectedProvince);
  }
  if (!response.ok) return verifyPickupProvinceOffline(latitude, longitude, expectedProvince);
  const result = await response.json().catch(() => ({})) as { address?: Record<string, string> };
  const address = result.address || {};
  if (!address.country_code) return verifyPickupProvinceOffline(latitude, longitude, expectedProvince);
  if ((address.country_code || "").toLowerCase() !== "es") {
    return { ok: false as const, status: 422, error: "The pickup GPS position could not be matched to a Spanish province." };
  }
  const expected = provinceNames(expectedProvince);
  const found = ["province", "county", "state_district", "state", "city"].flatMap((key) => address[key] ? provinceNames(address[key]) : []);
  if (!found.some((name) => expected.includes(name))) {
    return { ok: false as const, status: 422, error: "The selected province does not match the pickup GPS position." };
  }
  return { ok: true as const };
}

async function verifyPickupProvince(latitude: number, longitude: number, expectedProvince: string) {
  const mapsKey = process.env.GOOGLE_MAPS_SERVER_API_KEY;
  if (!mapsKey) return verifyPickupProvinceWithOsm(latitude, longitude, expectedProvince);
  const params = new URLSearchParams({
    latlng: latitude + "," + longitude,
    key: mapsKey,
    language: "es",
    result_type: "administrative_area_level_2",
  });
  const response = await fetch("https://maps.googleapis.com/maps/api/geocode/json?" + params.toString(), {
    cache: "no-store",
  });
  if (!response.ok) return { ok: false, status: 502, error: "Could not verify the pickup province." };
  const result = await response.json() as {
    status?: string;
    results?: Array<{ address_components?: Array<{ long_name?: string; short_name?: string; types?: string[] }> }>;
  };
  if (result.status !== "OK" || !result.results?.length) {
    return { ok: false, status: 422, error: "The pickup GPS position could not be matched to a Spanish province." };
  }
  const components = result.results.flatMap((entry) => entry.address_components || []);
  const country = components.find((component) => component.types?.includes("country"));
  const province = components.find((component) => component.types?.includes("administrative_area_level_2"));
  if (country?.short_name !== "ES" || !province ||
      normalizeProvince(province.long_name || province.short_name || "") !== normalizeProvince(expectedProvince)) {
    return { ok: false, status: 422, error: "The selected province does not match the pickup GPS position." };
  }
  return { ok: true as const };
}

// TEST ONLY: lets a passenger book without a saved card while card payments are not active.
// Needs TAXIYA_PAYMENTS_DISABLED_FOR_TEST=1 and never applies to the production database.
const PRODUCTION_PROJECT_REF = "xwfqabjpwmlrxomspvdx";
function cardOptionalForTest(supabaseUrl: string) {
  return process.env.TAXIYA_PAYMENTS_DISABLED_FOR_TEST === "1" && !supabaseUrl.includes(PRODUCTION_PROJECT_REF);
}

type PassengerAccess =
  | { error: string; status: number }
  | { userId: string; supabaseUrl: string; serviceKey: string };

async function getPassenger(request: Request): Promise<PassengerAccess> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!supabaseUrl || !anonKey || !serviceKey) return { error: "Booking service is not configured.", status: 503 as const };
  if (!token || token === authorization) return { error: "Authentication required.", status: 401 as const };

  const auth = await fetch(supabaseUrl + "/auth/v1/user", {
    headers: { apikey: anonKey, Authorization: "Bearer " + token },
    cache: "no-store",
  });
  if (!auth.ok) return { error: "Your session is invalid.", status: 401 as const };
  const user = await auth.json() as { id?: string };
  if (!user.id) return { error: "Authentication required.", status: 401 as const };

  const profileResponse = await fetch(
    supabaseUrl + "/rest/v1/profiles?select=role,stripe_customer_id,stripe_default_payment_method_id&id=eq." + encodeURIComponent(user.id),
    { headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }, cache: "no-store" },
  );
  if (!profileResponse.ok) return { error: "Passenger profile could not be verified.", status: 502 as const };
  const profiles = await profileResponse.json() as Array<{
    role?: string;
    stripe_customer_id?: string | null;
    stripe_default_payment_method_id?: string | null;
  }>;
  const profile = profiles[0];
  if (!profile || profile.role !== "passenger") return { error: "Only passenger accounts can request a ride.", status: 403 as const };
  // In-car payments (default): the passenger pays the driver, so no saved card is needed.
  // TAXIYA_PAYMENT_MODE=stripe brings back the saved-card requirement for in-app payments.
  const stripeMode = process.env.TAXIYA_PAYMENT_MODE === "stripe";
  if (stripeMode && (!profile.stripe_customer_id || !profile.stripe_default_payment_method_id) && !cardOptionalForTest(supabaseUrl)) {
    return { error: "Add and save a bank card before requesting a ride.", status: 402 as const };
  }
  return { userId: user.id, supabaseUrl, serviceKey };
}

async function hasUnratedTrip(supabaseUrl: string, serviceKey: string, passengerId: string) {
  const response = await fetch(supabaseUrl + "/rest/v1/rpc/has_unrated_trip", {
    method: "POST",
    headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" },
    body: JSON.stringify({ p_passenger_id: passengerId }),
    cache: "no-store",
  });
  if (!response.ok) return null;
  return (await response.json()) === true;
}

const RATING_REQUIRED_MESSAGE = "Please rate your previous trip (1-5 stars) before requesting a new one.";

function ratingRequired() {
  return NextResponse.json({ error: RATING_REQUIRED_MESSAGE, code: "RATING_REQUIRED" }, { status: 409, headers: { "Cache-Control": "no-store" } });
}

async function insertTrip(
  supabaseUrl: string,
  serviceKey: string,
  row: Record<string, unknown>,
  idempotent = false,
) {
  const url = supabaseUrl + "/rest/v1/trips" + (idempotent ? "?on_conflict=id" : "");
  const response = await fetch(url, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: "Bearer " + serviceKey,
      "Content-Type": "application/json",
      Prefer: idempotent ? "resolution=ignore-duplicates,return=representation" : "return=representation",
    },
    body: JSON.stringify(row),
    cache: "no-store",
  });
  if (!response.ok) {
    // The preflight can become stale while a driver completes the trip.
    const failure = await response.json().catch(() => null) as { code?: string; message?: string } | null;
    if (failure?.code === "P0001" && failure.message?.startsWith("RATING_REQUIRED:")) throw new Error("TAXIYA_RATING_REQUIRED");
    if (failure?.code === "P0001" && failure.message?.startsWith("ACTIVE_TRIP:")) throw new Error("TAXIYA_ACTIVE_TRIP");
    return null;
  }
  const rows = await response.json() as Array<{ id?: string }>;
  if (rows[0]?.id) return rows[0];
  if (idempotent && typeof row.id === "string") {
    const existing = await fetch(
      supabaseUrl + "/rest/v1/trips?select=id&id=eq." + encodeURIComponent(row.id) + "&passenger_id=eq." + encodeURIComponent(String(row.passenger_id)),
      { headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }, cache: "no-store" },
    );
    if (existing.ok) {
      const found = await existing.json() as Array<{ id?: string }>;
      if (found[0]?.id) return found[0];
    }
  }
  return null;
}

export async function POST(request: Request) {
  const limited = rateLimit(request, "trips-book", 20, 60000);
  if (limited) return limited;
  try {
    const passenger = await getPassenger(request);
    if ("error" in passenger) return fail(passenger.error, passenger.status);

    const body = await request.json() as BookingInput;
    const action = body.action;
    if (action !== "taxi_create" && !vtcEnabled()) return fail("VTC is not available in this app.", 403);
    const payMethod = paymentMethod(body.payment_method);
    if (!payMethod) return fail("Choose card (driver's terminal) or cash.", 400);
    if (action === "taxi_create") {
      if (typeof body.request_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.request_id) ||
          body.service_type !== "taxi" ||
          typeof body.pickup_address !== "string" || !body.pickup_address.trim() || body.pickup_address.length > 300 ||
          typeof body.destination_address !== "string" || !body.destination_address.trim() || body.destination_address.length > 300 ||
          typeof body.pickup_province !== "string" || !provinces.has(body.pickup_province) ||
          !validCoordinates(body.pickup_latitude, body.pickup_longitude)) {
        return fail("Check the pickup, destination, province and GPS position.", 400);
      }
      const provinceCheck = await verifyPickupProvince(body.pickup_latitude!, body.pickup_longitude!, body.pickup_province);
      if (!provinceCheck.ok) return fail(provinceCheck.error, provinceCheck.status);
      const unrated = await hasUnratedTrip(passenger.supabaseUrl, passenger.serviceKey, passenger.userId);
      if (unrated === null) return fail("Could not verify your previous trip rating. Try again.", 503);
      if (unrated) return ratingRequired();
      const trip = await insertTrip(passenger.supabaseUrl, passenger.serviceKey, {
        id: body.request_id,
        passenger_id: passenger.userId,
        service_type: "taxi",
        // A taxi is priced by its official taximeter; the database requires this for taxi trips.
        fare_calculation_mode: "taximeter",
        vehicle_category: "standard",
        pickup_address: body.pickup_address.trim(),
        destination_address: body.destination_address.trim(),
        pickup_province: body.pickup_province,
        pickup_latitude: body.pickup_latitude,
        pickup_longitude: body.pickup_longitude,
        // False for a typed address: its map point can be some way from the real door.
        pickup_precise: body.pickup_precise !== false,
        payment_method: payMethod,
      }, true);
      if (!trip?.id) return fail("Taxi request could not be created.", 502);
      return NextResponse.json({ trip_id: trip.id, created: true });
    }

    const signingSecret = process.env.TAXIYA_QUOTE_SIGNING_SECRET;
    if (!signingSecret || signingSecret.length < 32) return fail("Secure VTC quotes are not configured.", 503);

    if (action === "quote") {
      if (body.service_type !== "vtc" ||
          typeof body.pickup_address !== "string" || !body.pickup_address.trim() || body.pickup_address.length > 300 ||
          typeof body.destination_address !== "string" || !body.destination_address.trim() || body.destination_address.length > 300 ||
          typeof body.pickup_province !== "string" || !provinces.has(body.pickup_province) ||
          !validCoordinates(body.pickup_latitude, body.pickup_longitude)) {
        return fail("Check the pickup, destination, province and GPS position.", 400);
      }

      const mapsKey = process.env.GOOGLE_MAPS_SERVER_API_KEY;
      if (!mapsKey) return fail("VTC route calculation is not configured yet.", 503);

      let tariffs: Record<string, {
        base_fare_cents: number;
        per_km_cents: number;
        per_minute_cents: number;
        minimum_fare_cents: number;
      }>;
      try {
        tariffs = JSON.parse(process.env.VTC_TARIFFS_JSON || "{}");
      } catch {
        return fail("VTC tariffs are not configured correctly.", 503);
      }
      const tariff = tariffs[body.pickup_province];
      if (!tariff || ![tariff.base_fare_cents, tariff.per_km_cents, tariff.per_minute_cents, tariff.minimum_fare_cents].every(
        (value) => Number.isInteger(value) && value >= 0,
      ) || tariff.minimum_fare_cents < 1) {
        return fail("There is no approved VTC tariff configured for this province yet.", 503);
      }

      const provinceCheck = await verifyPickupProvince(body.pickup_latitude!, body.pickup_longitude!, body.pickup_province!);
      if (!provinceCheck.ok) return fail(provinceCheck.error, provinceCheck.status);

      const routeResponse = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": mapsKey,
          "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.legs.endLocation",
        },
        body: JSON.stringify({
          origin: { location: { latLng: { latitude: body.pickup_latitude, longitude: body.pickup_longitude } } },
          destination: { address: body.destination_address.trim() + ", España" },
          travelMode: "DRIVE",
          regionCode: "ES",
          languageCode: "es",
        }),
        cache: "no-store",
      });
      if (!routeResponse.ok) return fail("The route could not be calculated. Check the destination and try again.", 422);
      const routeData = await routeResponse.json() as {
        routes?: Array<{
          distanceMeters?: number;
          duration?: string;
          legs?: Array<{ endLocation?: { latLng?: { latitude?: number; longitude?: number } } }>;
        }>;
      };
      const route = routeData.routes?.[0];
      const distance = route?.distanceMeters;
      const durationSeconds = Number.parseFloat((route?.duration || "").replace(/s$/, ""));
      const destinationPoint = route?.legs?.[0]?.endLocation?.latLng;
      if (!Number.isFinite(distance) || !Number.isFinite(durationSeconds) || distance! < 1 ||
          !destinationPoint || !validCoordinates(destinationPoint.latitude, destinationPoint.longitude)) {
        return fail("A valid driving route was not found.", 422);
      }
      const distanceKm = distance! / 1000;
      const durationMinutes = durationSeconds / 60;
      const calculated = Math.ceil(
        tariff.base_fare_cents +
        distanceKm * tariff.per_km_cents +
        durationMinutes * tariff.per_minute_cents,
      );
      const fare = Math.max(tariff.minimum_fare_cents, calculated);
      if (!Number.isSafeInteger(fare) || fare > 10000000) return fail("The calculated fare is outside the permitted range.", 422);

      const payload: QuotePayload = {
        quote_id: randomUUID(),
        passenger_id: passenger.userId,
        service_type: "vtc",
        pickup_address: body.pickup_address.trim(),
        destination_address: body.destination_address.trim(),
        pickup_province: body.pickup_province,
        pickup_latitude: body.pickup_latitude!,
        pickup_longitude: body.pickup_longitude!,
        destination_latitude: destinationPoint.latitude!,
        destination_longitude: destinationPoint.longitude!,
        quoted_fare_cents: fare,
        distance_meters: Math.round(distance!),
        duration_seconds: Math.round(durationSeconds),
        expires_at: Math.floor(Date.now() / 1000) + 300,
      };
      return NextResponse.json({
        quote_token: makeToken(payload, signingSecret),
        amount_cents: fare,
        currency: "EUR",
        distance_meters: payload.distance_meters,
        duration_seconds: payload.duration_seconds,
        expires_in_seconds: 300,
      });
    }

    if (action === "create") {
      if (typeof body.quote_token !== "string") return fail("A valid VTC quote is required.", 400);
      const quote = readToken(body.quote_token, signingSecret);
      if (!quote || quote.passenger_id !== passenger.userId) return fail("The VTC quote is invalid or expired. Request a new quote.", 409);
      const unrated = await hasUnratedTrip(passenger.supabaseUrl, passenger.serviceKey, passenger.userId);
      if (unrated === null) return fail("Could not verify your previous trip rating. Try again.", 503);
      if (unrated) return ratingRequired();
      const trip = await insertTrip(passenger.supabaseUrl, passenger.serviceKey, {
        id: quote.quote_id,
        passenger_id: quote.passenger_id,
        service_type: "vtc",
        pickup_address: quote.pickup_address,
        destination_address: quote.destination_address,
        pickup_province: quote.pickup_province,
        pickup_latitude: quote.pickup_latitude,
        pickup_longitude: quote.pickup_longitude,
        destination_latitude: quote.destination_latitude,
        destination_longitude: quote.destination_longitude,
        quoted_fare_cents: quote.quoted_fare_cents,
        fare_source: "server_vtc_quote",
        payment_method: payMethod,
      }, true);
      if (!trip?.id) return fail("The VTC request could not be saved.", 502);
      return NextResponse.json({ trip_id: trip.id, created: true, amount_cents: quote.quoted_fare_cents });
    }

    return fail("Unsupported booking action.", 400);
  } catch (error) {
    if (error instanceof Error && error.message === "TAXIYA_RATING_REQUIRED") return ratingRequired();
    if (error instanceof Error && error.message === "TAXIYA_ACTIVE_TRIP") {
      return NextResponse.json({ error: "Finish your current trip before requesting a new one.", code: "ACTIVE_TRIP" }, { status: 409, headers: { "Cache-Control": "no-store" } });
    }
    return fail("Could not process the ride request.", 500);
  }
}

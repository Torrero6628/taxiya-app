import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { launchProvinces } from "@/lib/spanish-coverage";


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
  passenger_count?: number;
  vehicle_category?: "standard" | "estate" | "minivan" | "premium" | "wheelchair_accessible";
  suitcase_count?: number;
  hand_luggage_count?: number;
  extra_luggage_count?: number;
  has_pet?: boolean;
  requires_wheelchair_access?: boolean;
  requires_foldable_wheelchair_storage?: boolean;
  requires_child_stroller?: boolean;
  requires_bicycle_transport?: boolean;
  requires_sports_equipment_transport?: boolean;
  child_seat_type?: "none" | "infant" | "child" | "booster";
  special_requirements?: string;
  airport_meet_greet?: boolean;
  scheduled_pickup_at?: string | null;
};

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
  passenger_count: number;
  vehicle_category: "standard" | "estate" | "minivan" | "premium" | "wheelchair_accessible";
  suitcase_count: number;
  hand_luggage_count: number;
  extra_luggage_count: number;
  has_pet: boolean;
  requires_wheelchair_access: boolean;
  requires_foldable_wheelchair_storage: boolean;
  requires_child_stroller: boolean;
  requires_bicycle_transport: boolean;
  requires_sports_equipment_transport: boolean;
  child_seat_type: "none" | "infant" | "child" | "booster";
  special_requirements: string | null;
  airport_meet_greet: boolean;
  base_fare_cents: number;
  category_surcharge_cents: number;
  extras_fare_cents: number;
  extras_breakdown: Record<string, number>;
  scheduled_pickup_at: string | null;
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

function validRideRequirements(body: BookingInput) {
  return ["standard", "estate", "minivan", "premium", "wheelchair_accessible"].includes(body.vehicle_category || "") && Number.isInteger(body.passenger_count) && body.passenger_count! >= 1 && body.passenger_count! <= 8 &&
    Number.isInteger(body.suitcase_count) && body.suitcase_count! >= 0 && body.suitcase_count! <= 12 &&
    Number.isInteger(body.hand_luggage_count) && body.hand_luggage_count! >= 0 && body.hand_luggage_count! <= 12 &&
    Number.isInteger(body.extra_luggage_count) && body.extra_luggage_count! >= 0 && body.extra_luggage_count! <= 12 &&
    typeof body.has_pet === "boolean" && [body.requires_wheelchair_access, body.requires_foldable_wheelchair_storage, body.requires_child_stroller, body.requires_bicycle_transport, body.requires_sports_equipment_transport].every(value => typeof value === "boolean") && (!body.requires_foldable_wheelchair_storage || body.requires_wheelchair_access || body.vehicle_category === "wheelchair_accessible") && ["none", "infant", "child", "booster"].includes(body.child_seat_type || "") && typeof body.special_requirements === "string" && body.special_requirements.length <= 500 && (body.airport_meet_greet === undefined || typeof body.airport_meet_greet === "boolean");
}

function rideRequirements(body: BookingInput) {
  return { vehicle_category: body.vehicle_category, passenger_count: body.passenger_count, suitcase_count: body.suitcase_count, hand_luggage_count: body.hand_luggage_count, extra_luggage_count: body.extra_luggage_count, has_pet: body.has_pet, requires_wheelchair_access: body.requires_wheelchair_access === true, requires_foldable_wheelchair_storage: body.requires_foldable_wheelchair_storage === true, requires_child_stroller: body.requires_child_stroller === true, requires_bicycle_transport: body.requires_bicycle_transport === true, requires_sports_equipment_transport: body.requires_sports_equipment_transport === true, child_seat_type: body.child_seat_type, special_requirements: body.special_requirements.trim() || null, airport_meet_greet: body.airport_meet_greet === true };
}

function validScheduledPickup(value: unknown): value is string | null | undefined {
  if (value === undefined || value === null || value === "") return true;
  if (typeof value !== "string") return false;
  const time = Date.parse(value);
  const now = Date.now();
  return Number.isFinite(time) && time >= now + 5 * 60 * 1000 && time <= now + 90 * 24 * 60 * 60 * 1000;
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

async function verifyPickupProvince(latitude: number, longitude: number, expectedProvince: string) {
  const mapsKey = process.env.GOOGLE_MAPS_SERVER_API_KEY;
  if (!mapsKey) return { ok: false, status: 503, error: "Google Geocoding is not configured for pickup verification." };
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

type PassengerAccess =
  | { error: string; status: number }
  | { userId: string; supabaseUrl: string; serviceKey: string };

async function getPassenger(request: Request): Promise<PassengerAccess> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return { error: "Server authentication is not configured.", status: 503 as const };
  }
  const cookieHeader = request.headers.get("cookie") || "";
  const accessCookie = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith("taxiya_access="));
  const token = accessCookie ? decodeURIComponent(accessCookie.slice("taxiya_access=".length)) : "";
  if (!token) return { error: "Authentication required.", status: 401 as const };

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
  if (!profile.stripe_customer_id || !profile.stripe_default_payment_method_id) {
    return { error: "Add and save a bank card before requesting a ride.", status: 402 as const };
  }
  return { userId: user.id, supabaseUrl, serviceKey };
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
  if (!response.ok) return null;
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
  const requestOrigin = request.headers.get("origin");
  let expectedOrigin: string;
  try {
    expectedOrigin = new URL(request.url).origin;
  } catch {
    return fail("Request origin could not be verified.", 403);
  }
  if (!requestOrigin || requestOrigin !== expectedOrigin) {
    return fail("Cross-origin request rejected.", 403);
  }

  try {
    const passenger = await getPassenger(request);
    if ("error" in passenger) return fail(passenger.error, passenger.status);

    const body = await request.json() as BookingInput;
    const action = body.action;
    if (action === "taxi_create") {
      if (typeof body.request_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.request_id) ||
          body.service_type !== "taxi" || body.vehicle_category === "premium" ||
          typeof body.pickup_address !== "string" || !body.pickup_address.trim() || body.pickup_address.length > 300 ||
          typeof body.destination_address !== "string" || !body.destination_address.trim() || body.destination_address.length > 300 ||
          typeof body.pickup_province !== "string" || !provinces.has(body.pickup_province) ||
          !validCoordinates(body.pickup_latitude, body.pickup_longitude) || !validRideRequirements(body) || !validScheduledPickup(body.scheduled_pickup_at)) {
        return fail("Check the pickup, destination, province and GPS position.", 400);
      }
      const provinceCheck = await verifyPickupProvince(body.pickup_latitude!, body.pickup_longitude!, body.pickup_province);
      if (!provinceCheck.ok) return fail(provinceCheck.error, provinceCheck.status);
      const trip = await insertTrip(passenger.supabaseUrl, passenger.serviceKey, {
        id: body.request_id,
        passenger_id: passenger.userId,
        service_type: "taxi",
        fare_calculation_mode: "taximeter",
        pickup_address: body.pickup_address.trim(),
        destination_address: body.destination_address.trim(),
        pickup_province: body.pickup_province,
        pickup_latitude: body.pickup_latitude,
        pickup_longitude: body.pickup_longitude,
        scheduled_pickup_at: body.scheduled_pickup_at ? new Date(body.scheduled_pickup_at).toISOString() : null,
        ...rideRequirements(body),
      }, true);
      if (!trip?.id) return fail("Taxi request could not be created.", 502);
      return NextResponse.json({ trip_id: trip.id, created: true });
    }

    const signingSecret = process.env.TAXIYA_QUOTE_SIGNING_SECRET;
    if (!signingSecret || signingSecret.length < 32) return fail("Secure VTC quotes are not configured.", 503);

    if (action === "quote") {
      if (!validRideRequirements(body) || body.service_type !== "vtc" ||
          typeof body.pickup_address !== "string" || !body.pickup_address.trim() || body.pickup_address.length > 300 ||
          typeof body.destination_address !== "string" || !body.destination_address.trim() || body.destination_address.length > 300 ||
          typeof body.pickup_province !== "string" || !provinces.has(body.pickup_province) ||
          !validCoordinates(body.pickup_latitude, body.pickup_longitude) || !validScheduledPickup(body.scheduled_pickup_at)) {
        return fail("Check the pickup, destination, province and GPS position.", 400);
      }

      const mapsKey = process.env.GOOGLE_MAPS_SERVER_API_KEY;
      if (!mapsKey) return fail("VTC route calculation is not configured yet.", 503);

      const tariffResponse = await fetch(
        supabaseUrl + "/rest/v1/ride_tariff_settings?select=base_fare_cents,per_km_cents,per_minute_cents,minimum_fare_cents,category_multipliers,extra_fees_cents,is_active&province=eq." + encodeURIComponent(body.pickup_province!),
        { headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }, cache: "no-store" },
      );
      if (!tariffResponse.ok) return fail("Provincial VTC tariff settings could not be loaded.", 503);
      const tariffRows = await tariffResponse.json() as Array<{
        is_active: boolean;
        base_fare_cents: number | null;
        per_km_cents: number | null;
        per_minute_cents: number | null;
        minimum_fare_cents: number | null;
        category_multipliers: Record<string, number>;
        extra_fees_cents: Record<string, number>;
      }>;
      const tariff = tariffRows[0];
      if (!tariff?.is_active || ![tariff.base_fare_cents, tariff.per_km_cents, tariff.per_minute_cents, tariff.minimum_fare_cents].every(
        (value) => Number.isInteger(value) && value! >= 0,
      ) || tariff.minimum_fare_cents! < 1) {
        return fail("There is no approved VTC tariff configured for this province yet.", 503);
      }

      const provinceCheck = await verifyPickupProvince(body.pickup_latitude!, body.pickup_longitude!, body.pickup_province!);
      if (!provinceCheck.ok) return fail(provinceCheck.error, provinceCheck.status);

      const routeResponse = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": mapsKey,
          "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.legs.endLocation,routes.polyline.encodedPolyline",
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
          polyline?: { encodedPolyline?: string };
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
      const categoryMultipliers = tariff.category_multipliers || {};
      const categoryMultiplier = categoryMultipliers[body.vehicle_category || "standard"];
      if (typeof categoryMultiplier !== "number" || !Number.isFinite(categoryMultiplier) || categoryMultiplier < 1 || categoryMultiplier > 5) {
        return fail("The selected VTC category tariff is not configured yet.", 503);
      }
      const distanceKm = distance! / 1000;
      const durationMinutes = durationSeconds / 60;
      const calculated = Math.ceil(
        tariff.base_fare_cents! +
        distanceKm * tariff.per_km_cents! +
        durationMinutes * tariff.per_minute_cents!,
      );
      const baseFare = Math.max(tariff.minimum_fare_cents!, calculated);
      const categoryFare = Math.max(tariff.minimum_fare_cents!, Math.ceil(baseFare * categoryMultiplier));
      const categorySurcharge = categoryFare - baseFare;
      const configuredFees = tariff.extra_fees_cents || {};
      const extrasBreakdown: Record<string, number> = {};
      const requiredFeeKeys: string[] = [];
      if (body.has_pet) requiredFeeKeys.push("pet");
      if (body.child_seat_type !== "none") {
        requiredFeeKeys.push(body.child_seat_type === "infant" ? "child_seat_infant" : body.child_seat_type === "child" ? "child_seat_child" : "child_seat_booster");
      }
      if ((body.extra_luggage_count || 0) > 0) requiredFeeKeys.push("oversized_luggage");
      if (body.airport_meet_greet) requiredFeeKeys.push("airport_meet_greet");
      const missingFee = requiredFeeKeys.find((key) => !Number.isInteger(configuredFees[key]) || configuredFees[key] < 0);
      if (missingFee) return fail("The selected extra service is not priced in this province yet: " + missingFee + ".", 503);
      for (const key of requiredFeeKeys) {
        const multiplier = key === "oversized_luggage" ? (body.extra_luggage_count || 0) : 1;
        extrasBreakdown[key] = configuredFees[key] * multiplier;
      }
      const extrasFare = Object.values(extrasBreakdown).reduce((sum, value) => sum + value, 0);
      const fare = categoryFare + extrasFare;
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
        scheduled_pickup_at: body.scheduled_pickup_at ? new Date(body.scheduled_pickup_at).toISOString() : null,
        ...rideRequirements(body),
      };
      return NextResponse.json({
        quote_token: makeToken(payload, signingSecret),
        amount_cents: fare,
        base_amount_cents: baseFare,
        category_surcharge_cents: categorySurcharge,
        extras_fare_cents: extrasFare,
        extras_breakdown: extrasBreakdown,
        currency: "EUR",
        distance_meters: payload.distance_meters,
        duration_seconds: payload.duration_seconds,
        encoded_polyline: route?.polyline?.encodedPolyline || "",
        expires_in_seconds: 300,
      });
    }

    if (action === "create") {
      if (typeof body.quote_token !== "string") return fail("A valid VTC quote is required.", 400);
      const quote = readToken(body.quote_token, signingSecret);
      if (!quote || quote.passenger_id !== passenger.userId) return fail("The VTC quote is invalid or expired. Request a new quote.", 409);
      const trip = await insertTrip(passenger.supabaseUrl, passenger.serviceKey, {
        id: quote.quote_id,
        passenger_id: quote.passenger_id,
        service_type: "vtc",
        pickup_address: quote.pickup_address,
        destination_address: quote.destination_address,
        pickup_province: quote.pickup_province,
        pickup_latitude: quote.pickup_latitude,
        pickup_longitude: quote.pickup_longitude,
        scheduled_pickup_at: quote.scheduled_pickup_at,
        destination_latitude: quote.destination_latitude,
        destination_longitude: quote.destination_longitude,
        quoted_fare_cents: quote.quoted_fare_cents,
        base_fare_cents: quote.base_fare_cents,
        category_surcharge_cents: quote.category_surcharge_cents,
        extras_fare_cents: quote.extras_fare_cents,
        extras_breakdown: quote.extras_breakdown,
        airport_meet_greet: quote.airport_meet_greet,
        fare_source: "server_vtc_quote",
        vehicle_category: quote.vehicle_category, passenger_count: quote.passenger_count, suitcase_count: quote.suitcase_count, hand_luggage_count: quote.hand_luggage_count, extra_luggage_count: quote.extra_luggage_count, has_pet: quote.has_pet, child_seat_type: quote.child_seat_type,
        requires_wheelchair_access: quote.requires_wheelchair_access,
        requires_foldable_wheelchair_storage: quote.requires_foldable_wheelchair_storage,
        requires_child_stroller: quote.requires_child_stroller,
        requires_bicycle_transport: quote.requires_bicycle_transport,
        requires_sports_equipment_transport: quote.requires_sports_equipment_transport,
        special_requirements: quote.special_requirements,
      }, true);
      if (!trip?.id) return fail("The VTC request could not be saved.", 502);
      return NextResponse.json({ trip_id: trip.id, created: true, amount_cents: quote.quoted_fare_cents });
    }

    return fail("Unsupported booking action.", 400);
  } catch {
    return fail("Could not process the ride request.", 500);
  }
}

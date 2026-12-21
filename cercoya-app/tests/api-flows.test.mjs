import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { POST as createTrip } from "../app/api/trips/book/route.ts";
import { POST as createCheckout } from "../app/api/stripe/checkout/route.ts";
import { POST as stripeWebhook } from "../app/api/stripe/webhook/route.ts";
import { GET as nearbyVehicles } from "../app/api/vehicles/nearby/route.ts";
import { POST as uploadDriverDocument } from "../app/api/driver/documents/route.ts";
import { POST as reviewDriverVerification, GET as getDriverVerification } from "../app/api/admin/driver-verification/route.ts";
import { GET as healthStatus } from "../app/api/health/route.ts";
import { POST as taximeterWebhook } from "../app/api/taximeter/webhook/route.ts";
import { POST as cancelTrip } from "../app/api/trips/cancel/route.ts";
import { POST as createConnectAccount } from "../app/api/stripe/connect/route.ts";
import { POST as betaAccess } from "../app/api/beta-access/route.ts";
import { formatEuro, payoutTotals, summarizeEarnings } from "../lib/driver-earnings.ts";
import { POST as registerPush } from "../app/api/push/register/route.ts";
import { POST as dispatchPush } from "../app/api/push/dispatch/route.ts";
import { generateKeyPairSync } from "node:crypto";
import { emptyPushState, syncPushRegistration, unregisterPushOnSignOut } from "../lib/native-push.ts";
import { classifyFcmError } from "../lib/push.ts";
import { POST as processDeletion } from "../app/api/admin/account-deletions/route.ts";
import { GET as listSuspensions, POST as changeSuspension } from "../app/api/admin/driver-suspensions/route.ts";
import { POST as requestAccountDeletion } from "../app/api/account/delete-request/route.ts";
import { rateLimit, resetRateLimitsForTests } from "../lib/rate-limit.ts";
import { proxy as closedBetaProxy } from "../proxy.ts";
import { GET as getConnectStatus } from "../app/api/stripe/connect/status/route.ts";
import { launchCities, launchProvinces, provinceMapPoints } from "../lib/spanish-coverage.ts";
import { DRIVER_REQUIRED_DOCUMENTS, PLATFORM_COMMISSION_BPS, PUBLIC_MAP_SERVICE_TYPES } from "../lib/service-policy.ts";

const passengerId = "11111111-1111-4111-8111-111111111111";
const driverId = "22222222-2222-4222-8222-222222222222";
const tripId = "33333333-3333-4333-8333-333333333333";
const vehicleId = "44444444-4444-4444-8444-444444444444";
const sessionId = "cs_test_taxiya_123";
const originalFetch = globalThis.fetch;
const originalEnv = { ...process.env };

function configureEnv(extra = {}) {
  Object.assign(process.env, {
    NEXT_PUBLIC_SUPABASE_URL: "https://supabase.test",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon_test",
    SUPABASE_SERVICE_ROLE_KEY: "service_test",
    STRIPE_SECRET_KEY: "sk_test_taxiya",
    STRIPE_WEBHOOK_SECRET: "whsec_taxiya_test",
    NEXT_PUBLIC_APP_URL: "https://taxiya.test",
    VERCEL_ENV: "preview",
    TAXIYA_ACCOUNT_PREVIEW_ENABLED: "true",
    TAXIYA_QUOTE_SIGNING_SECRET: "test-quote-signing-secret-with-at-least-32-characters",
    GOOGLE_MAPS_SERVER_API_KEY: "maps_test",
    NEXT_PUBLIC_ENABLE_VTC: "1",
    VTC_TARIFFS_JSON: JSON.stringify({
      Madrid: { base_fare_cents: 300, per_km_cents: 120, per_minute_cents: 20, minimum_fare_cents: 500 }
    }),
    ...extra,
  });
}

function restoreEnv() {
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
  globalThis.fetch = originalFetch;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function request(url, body, headers = {}) {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function authAndPassengerProfile(url) {
  if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
  if (url.includes("/rest/v1/profiles?select=role,stripe_customer_id")) {
    return json([{ role: "passenger", stripe_customer_id: "cus_test_passenger", stripe_default_payment_method_id: "pm_test_card" }]);
  }
  return null;
}

let unratedTrip = false;

test("A new booking is refused with 409 until the previous completed trip is rated", async () => {
  configureEnv();
  let inserted = false;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    const auth = authAndPassengerProfile(url);
    if (auth) return auth;
    if (url.includes("maps.googleapis.com/maps/api/geocode/json")) return json({ status: "OK", results: [{ address_components: [{ long_name: "Madrid", short_name: "M", types: ["administrative_area_level_2"] }, { long_name: "España", short_name: "ES", types: ["country"] }] }] });
    if (url.includes("/rest/v1/rpc/has_unrated_trip")) return json(true);
    if (url.includes("/rest/v1/trips?on_conflict=id") && init.method === "POST") inserted = true;
    throw new Error("Unexpected request: " + url);
  };
  try {
    const response = await createTrip(request("https://taxiya.test/api/trips/book", {
      action: "taxi_create", request_id: tripId, service_type: "taxi",
      pickup_address: "Puerta del Sol, Madrid", destination_address: "Atocha, Madrid", pickup_province: "Madrid",
      pickup_latitude: 40.4169, pickup_longitude: -3.7035,
    }, { authorization: "Bearer passenger-token" }));
    assert.equal(response.status, 409);
    const refusal = await response.json();
    assert.match(refusal.error, /rate your previous trip/i);
    assert.equal(refusal.code, "RATING_REQUIRED");
    assert.equal(inserted, false);
  } finally {
    restoreEnv();
  }
});

test("TAXI booking creates a passenger-owned request with a stable request ID", async () => {
  configureEnv();
  let inserted;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    const auth = authAndPassengerProfile(url);
    if (auth) return auth;
    if (url.includes("maps.googleapis.com/maps/api/geocode/json")) return json({ status: "OK", results: [{ address_components: [{ long_name: "Madrid", short_name: "M", types: ["administrative_area_level_2"] }, { long_name: "España", short_name: "ES", types: ["country"] }] }] });
    if (url.includes("/rest/v1/rpc/has_unrated_trip")) return json(unratedTrip);
    if (url.includes("/rest/v1/trips?on_conflict=id") && init.method === "POST") {
      inserted = JSON.parse(init.body);
      return json([{ id: inserted.id }], 201);
    }
    throw new Error("Unexpected request: " + url);
  };
  try {
    const response = await createTrip(request("https://taxiya.test/api/trips/book", {
      action: "taxi_create",
      request_id: tripId,
      service_type: "taxi",
      pickup_address: "Puerta del Sol, Madrid",
      destination_address: "Atocha, Madrid",
      pickup_province: "Madrid",
      pickup_latitude: 40.4168,
      pickup_longitude: -3.7038,
    }, { authorization: "Bearer passenger-token" }));
    assert.equal(response.status, 200, await response.clone().text());
    assert.deepEqual(await response.json(), { trip_id: tripId, created: true });
    assert.equal(inserted.passenger_id, passengerId);
    assert.equal(inserted.service_type, "taxi");
    assert.equal(inserted.id, tripId);
  } finally {
    restoreEnv();
  }
});

test("Taxi-only app refuses VTC quotes when VTC is switched off", async () => {
  configureEnv({ NEXT_PUBLIC_ENABLE_VTC: "0" });
  globalThis.fetch = async (input) => {
    const url = String(input);
    const auth = authAndPassengerProfile(url);
    if (auth) return auth;
    throw new Error("Unexpected request: " + url);
  };
  try {
    const response = await createTrip(request("https://taxiya.test/api/trips/book", {
      action: "quote",
      service_type: "vtc",
      pickup_address: "Puerta del Sol, Madrid",
      destination_address: "Atocha, Madrid",
      pickup_province: "Madrid",
      pickup_latitude: 40.4168,
      pickup_longitude: -3.7038,
    }, { authorization: "Bearer passenger-token" }));
    assert.equal(response.status, 403);
  } finally {
    restoreEnv();
  }
});

test("VTC quote is server-priced and can be converted into a trip", async () => {
  configureEnv();
  let inserted;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    const auth = authAndPassengerProfile(url);
    if (auth) return auth;
    if (url.includes("maps.googleapis.com/maps/api/geocode/json")) return json({ status: "OK", results: [{ address_components: [{ long_name: "Madrid", short_name: "M", types: ["administrative_area_level_2"] }, { long_name: "España", short_name: "ES", types: ["country"] }] }] });
    if (url.includes("routes.googleapis.com/directions/v2:computeRoutes")) {
      return json({ routes: [{
        distanceMeters: 10000,
        duration: "1200s",
        legs: [{ endLocation: { latLng: { latitude: 40.4, longitude: -3.7 } } }],
      }] });
    }
    if (url.includes("/rest/v1/rpc/has_unrated_trip")) return json(unratedTrip);
    if (url.includes("/rest/v1/trips?on_conflict=id") && init.method === "POST") {
      inserted = JSON.parse(init.body);
      return json([{ id: inserted.id }], 201);
    }
    throw new Error("Unexpected request: " + url);
  };
  try {
    const quoteResponse = await createTrip(request("https://taxiya.test/api/trips/book", {
      action: "quote",
      service_type: "vtc",
      pickup_address: "Puerta del Sol, Madrid",
      destination_address: "Atocha, Madrid",
      pickup_province: "Madrid",
      pickup_latitude: 40.4168,
      pickup_longitude: -3.7038,
    }, { authorization: "Bearer passenger-token" }));
    assert.equal(quoteResponse.status, 200, await quoteResponse.clone().text());
    const quote = await quoteResponse.json();
    assert.equal(quote.currency, "EUR");
    assert.equal(quote.amount_cents, 1900);
    assert.equal(quote.expires_in_seconds, 300);

    const createResponse = await createTrip(request("https://taxiya.test/api/trips/book", {
      action: "create",
      quote_token: quote.quote_token,
    }, { authorization: "Bearer passenger-token" }));
    assert.equal(createResponse.status, 200);
    assert.equal(inserted.service_type, "vtc");
    assert.equal(inserted.quoted_fare_cents, 1900);
    assert.equal(inserted.fare_source, "server_vtc_quote");
  } finally {
    restoreEnv();
  }
});

test("Stripe Checkout sends the 5% platform fee and 95% driver transfer", async () => {
  configureEnv();
  let checkoutForm;
  let paymentCreated = false;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
    if (url.includes("/rest/v1/trips?select=id,passenger_id")) {
      return json([{
        id: tripId, passenger_id: passengerId, assigned_driver_id: driverId,
        status: "completed", currency: "EUR", final_fare_cents: 12000,
        platform_fee_cents: 600, driver_payout_cents: 11400,
      }]);
    }
    if (url.includes("/rest/v1/profiles?select=id,role,stripe_account_id")) {
      return json([{ id: driverId, role: "driver", stripe_account_id: "acct_test_driver" }]);
    }
    if (url.endsWith("/v1/accounts/acct_test_driver")) {
      return json({ payouts_enabled: true, capabilities: { transfers: "active" } });
    }
    if (url.includes("/rest/v1/trip_payments?select=id,payment_status")) return json([]);
    if (url.endsWith("/rest/v1/trip_payments") && init.method === "POST") {
      paymentCreated = true;
      const paymentRecord = JSON.parse(init.body);
      assert.equal(paymentRecord.commission_bps, 500);
      assert.equal(paymentRecord.platform_fee_cents, 600);
      assert.equal(paymentRecord.driver_payout_cents, 11400);
      return json([{ id: "payment_test_1" }], 201);
    }
    if (url.endsWith("/v1/checkout/sessions") && init.method === "POST") {
      checkoutForm = new URLSearchParams(init.body);
      return json({ id: sessionId, url: "https://checkout.stripe.test/session" });
    }
    if (url.includes("/rest/v1/trip_payments?trip_id=") && init.method === "PATCH") {
      return json([{ id: "payment_test_1" }]);
    }
    throw new Error("Unexpected request: " + url);
  };
  try {
    const response = await createCheckout(request("https://taxiya.test/api/stripe/checkout", {
      trip_id: tripId,
    }, { authorization: "Bearer passenger-token" }));
    assert.equal(response.status, 200);
    assert.equal((await response.json()).url, "https://checkout.stripe.test/session");
    assert.equal(paymentCreated, true);
    assert.equal(checkoutForm.get("payment_intent_data[application_fee_amount]"), "600");
    assert.equal(checkoutForm.get("payment_intent_data[transfer_data][destination]"), "acct_test_driver");
    assert.equal(checkoutForm.get("line_items[0][price_data][unit_amount]"), "12000");
  } finally {
    restoreEnv();
  }
});

test("Stripe Checkout reuses an open session instead of creating a second charge", async () => {
  configureEnv();
  let createSessionCalls = 0;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
    if (url.includes("/rest/v1/trips?select=id,passenger_id")) {
      return json([{
        id: tripId, passenger_id: passengerId, assigned_driver_id: driverId,
        status: "completed", currency: "EUR", final_fare_cents: 12000,
        platform_fee_cents: 600, driver_payout_cents: 11400,
      }]);
    }
    if (url.includes("/rest/v1/profiles?select=id,role,stripe_account_id")) {
      return json([{ id: driverId, role: "driver", stripe_account_id: "acct_test_driver" }]);
    }
    if (url.endsWith("/v1/accounts/acct_test_driver")) {
      return json({ payouts_enabled: true, capabilities: { transfers: "active" } });
    }
    if (url.includes("/rest/v1/trip_payments?select=id,payment_status")) {
      return json([{
        id: "payment_test_1", payment_status: "pending",
        stripe_checkout_session_id: sessionId, provider_payment_id: null, amount_cents: 12000,
      }]);
    }
    if (url.endsWith("/v1/checkout/sessions/" + sessionId)) {
      return json({ status: "open", url: "https://checkout.stripe.test/existing" });
    }
    if (url.endsWith("/v1/checkout/sessions") && init.method === "POST") {
      createSessionCalls += 1;
      return json({ id: "cs_test_second", url: "https://checkout.stripe.test/second" });
    }
    throw new Error("Unexpected request: " + url);
  };
  try {
    const response = await createCheckout(request("https://taxiya.test/api/stripe/checkout", {
      trip_id: tripId,
    }, { authorization: "Bearer passenger-token" }));
    assert.equal(response.status, 200);
    assert.equal((await response.json()).url, "https://checkout.stripe.test/existing");
    assert.equal(createSessionCalls, 0);
  } finally {
    restoreEnv();
  }
});

test("Stripe webhook verifies signatures and records a paid trip exactly once", async () => {
  configureEnv();
  let currentStatus = "pending";
  let patchCalls = 0;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes("/rest/v1/trip_payments?select=id,trip_id")) {
      return json([{
        id: "payment_test_1", trip_id: tripId, passenger_id: passengerId,
        driver_id: driverId, amount_cents: 12000, payment_status: currentStatus,
        stripe_checkout_session_id: sessionId,
      }]);
    }
    if (url.includes("/rest/v1/trip_payments?trip_id=") && init.method === "PATCH") {
      patchCalls += 1;
      currentStatus = "paid";
      return json([{ id: "payment_test_1" }]);
    }
    throw new Error("Unexpected request: " + url);
  };
  try {
    const event = {
      type: "checkout.session.completed",
      data: { object: {
        id: sessionId, object: "checkout.session", payment_status: "paid",
        payment_intent: "pi_test_taxiya", amount_total: 12000, currency: "eur",
        metadata: { trip_id: tripId, passenger_id: passengerId, driver_id: driverId },
      } },
    };
    const payload = JSON.stringify(event);
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", process.env.STRIPE_WEBHOOK_SECRET)
      .update(timestamp + "." + payload, "utf8").digest("hex");
    const headers = { "stripe-signature": "t=" + timestamp + ",v1=" + signature };

    const bad = await stripeWebhook(request("https://taxiya.test/api/stripe/webhook", event, {
      "stripe-signature": "t=" + timestamp + ",v1=" + "0".repeat(64),
    }));
    assert.equal(bad.status, 400);

    const first = await stripeWebhook(new Request("https://taxiya.test/api/stripe/webhook", {
      method: "POST", headers: { "content-type": "application/json", ...headers }, body: payload,
    }));
    assert.equal(first.status, 200);
    assert.equal(currentStatus, "paid");
    assert.equal(patchCalls, 1);

    const duplicate = await stripeWebhook(new Request("https://taxiya.test/api/stripe/webhook", {
      method: "POST", headers: { "content-type": "application/json", ...headers }, body: payload,
    }));
    assert.equal(duplicate.status, 200);
    assert.equal(patchCalls, 1);
  } finally {
    restoreEnv();
  }
});


test("Nationwide map covers all 50 Spanish provinces plus Ceuta and Melilla", () => {
  assert.equal(launchProvinces.length, 52);
  assert.equal(provinceMapPoints.length, 52);
  assert.equal(new Set(provinceMapPoints.map((province) => province.name)).size, 52);
  assert.deepEqual(new Set(launchCities.map((city) => city.province)).size, 16);
  for (const province of provinceMapPoints) {
    const [lat, lng] = province.point;
    assert.ok(lat >= 27 && lat <= 44, province.name + " latitude outside Spain");
    assert.ok(lng >= -18 && lng <= 5, province.name + " longitude outside Spain");
  }
});

test("Nearby map only returns verified Taxi vehicles and never exposes pre-booking VTC positions", async () => {
  configureEnv();
  let vehicleQuery = "";
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
    if (url.includes("/rest/v1/profiles?select=role")) return json([{ role: "passenger" }]);
    if (url.includes("/rest/v1/vehicle_locations?")) {
      return json([{
        vehicle_id: vehicleId, driver_id: driverId,
        latitude: 37.3891, longitude: -5.9845, updated_at: new Date().toISOString(),
      }]);
    }
    if (url.includes("/rest/v1/vehicles?")) {
      vehicleQuery = url;
      return json([
        { id: vehicleId, driver_id: driverId, service_type: "taxi", make: "Test", model: "Taxi", service_province: "Sevilla" },
        { id: "55555555-5555-4555-8555-555555555555", driver_id: driverId, service_type: "vtc", make: "Test", model: "VTC", service_province: "Sevilla" },
      ]);
    }
    throw new Error("Unexpected request: " + url);
  };
  try {
    const response = await nearbyVehicles(new Request(
      "https://taxiya.test/api/vehicles/nearby?lat=37.3891&lng=-5.9845&province=Sevilla&service=all",
      { headers: { authorization: "Bearer passenger-token" } },
    ));
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.count, 1);
    assert.equal(result.vehicles[0].service_type, "taxi");
    assert.ok(new URL(vehicleQuery).searchParams.get("service_type") === "in.(taxi)");
    assert.equal(result.vehicles[0].latitude, 37.39);
    assert.equal(result.vehicles[0].longitude, -5.98);
  } finally {
    restoreEnv();
  }
});

test("Nearby map rejects unsupported provinces before querying live locations", async () => {
  configureEnv();
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("Should not query"); };
  try {
    const response = await nearbyVehicles(new Request(
      "https://taxiya.test/api/vehicles/nearby?lat=37.3891&lng=-5.9845&province=Lisboa",
      { headers: { authorization: "Bearer passenger-token" } },
    ));
    assert.equal(response.status, 400);
    assert.equal(called, false);
  } finally {
    restoreEnv();
  }
});


test("Driver document upload rejects a spoofed PDF before storage", async () => {
  configureEnv();
  let storageCalled = false;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: driverId });
    if (url.includes("/rest/v1/profiles?select=role")) return json([{ role: "driver" }]);
    if (url.includes("/rest/v1/vehicles?select=id,service_type,verification_status")) {
      return json([{ id: vehicleId, service_type: "taxi" }]);
    }
    if (url.includes("/storage/v1/object/")) storageCalled = true;
    throw new Error("Unexpected request: " + url);
  };
  try {
    const form = new FormData();
    form.set("vehicle_id", vehicleId);
    form.set("document_type", "taxi_license");
    form.set("file", new File([new Uint8Array([0x00, 0x01, 0x02])], "permit.pdf", { type: "application/pdf" }));
    const response = await uploadDriverDocument(new Request("https://taxiya.test/api/driver/documents", {
      method: "POST", headers: { authorization: "Bearer driver-token" }, body: form,
    }));
    assert.equal(response.status, 400);
    assert.equal(storageCalled, false);
  } finally {
    restoreEnv();
  }
});

test("Driver document upload requires a current expiry date for ITV, DGT, insurance and licence", async () => {
  configureEnv();
  let touched = false;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: driverId });
    touched = true;
    throw new Error("Unexpected request: " + url);
  };
  try {
    const send = async (type, expires) => {
      const form = new FormData();
      form.set("vehicle_id", vehicleId);
      form.set("document_type", type);
      if (expires) form.set("expires_on", expires);
      form.set("file", new File([new TextEncoder().encode("%PDF-1.4 test")], "a.pdf", { type: "application/pdf" }));
      return uploadDriverDocument(new Request("https://taxiya.test/api/driver/documents", {
        method: "POST", headers: { authorization: "Bearer driver-token" }, body: form,
      }));
    };
    assert.equal((await send("itv", "")).status, 400);
    assert.equal((await send("dgt_driver_record", "")).status, 400);
    assert.equal((await send("insurance", "2020-01-01")).status, 422);
    assert.equal((await send("driving_license", "not-a-date")).status, 400);
  } finally {
    restoreEnv();
  }
});

test("Driver document upload disables the vehicle before writing its review record", async () => {
  configureEnv();
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: driverId });
    if (url.includes("/rest/v1/profiles?select=role")) return json([{ role: "driver" }]);
    if (url.includes("/rest/v1/vehicles?select=id,service_type,verification_status")) {
      return json([{ id: vehicleId, service_type: "taxi" }]);
    }
    if (url.includes("/storage/v1/object/taxiya-driver-documents/") && init.method === "POST") {
      calls.push("storage-upload");
      return json({ Key: "uploaded" }, 200);
    }
    if (url.includes("/rest/v1/vehicles?id=eq.") && init.method === "PATCH") {
      calls.push("vehicle-deactivated");
      const update = JSON.parse(init.body);
      assert.equal(update.verification_status, "pending");
      assert.equal(update.is_online, false);
      assert.equal(update.is_available, false);
      return json([{ id: vehicleId }]);
    }
    if (url.endsWith("/rest/v1/documents") && init.method === "POST") {
      calls.push("document-record");
      const record = JSON.parse(init.body);
      assert.equal(record.owner_id, driverId);
      assert.equal(record.vehicle_id, vehicleId);
      assert.equal(record.document_type, "taxi_license");
      assert.equal(record.validity_type, "indefinite");
      assert.equal(record.review_status, "pending");
      return json([{ id: "66666666-6666-4666-8666-666666666666", review_status: "pending" }], 201);
    }
    throw new Error("Unexpected request: " + url);
  };
  try {
    const form = new FormData();
    form.set("vehicle_id", vehicleId);
    form.set("document_type", "taxi_license");
    form.set("validity_type", "indefinite");
    form.set("file", new File(["%PDF-1.4 TAXIYA"], "permit.pdf", { type: "application/pdf" }));
    const response = await uploadDriverDocument(new Request("https://taxiya.test/api/driver/documents", {
      method: "POST", headers: { authorization: "Bearer driver-token" }, body: form,
    }));
    assert.equal(response.status, 201);
    assert.deepEqual(calls, ["storage-upload", "vehicle-deactivated", "document-record"]);
  } finally {
    restoreEnv();
  }
});

test("Vehicle verification approval is blocked without province compliance confirmation", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
  let vehicleUpdated = false;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) {
      return json({ id: "77777777-7777-4777-8777-777777777777", email: "admin@taxiya.test", email_confirmed_at: new Date().toISOString() });
    }
    if (url.includes("/rest/v1/vehicles?select=id,driver_id,service_type")) {
      return json([{ id: vehicleId, driver_id: "99999999-9999-4999-8999-999999999999", service_type: "taxi", verification_status: "pending", permit_reference: "T-123", service_province: "Madrid" }]);
    }
    if (url.includes("/rest/v1/vehicles?id=eq.") && init.method === "PATCH") vehicleUpdated = true;
    throw new Error("Unexpected request: " + url);
  };
  try {
    const response = await reviewDriverVerification(request("https://taxiya.test/api/admin/driver-verification", {
      action: "review_vehicle", vehicle_id: vehicleId, decision: "approved",
    }, { authorization: "Bearer admin-token" }));
    assert.equal(response.status, 409);
    assert.equal(vehicleUpdated, false);
  } finally {
    restoreEnv();
  }
});

test("Unconfirmed or non-allowlisted users cannot approve driver vehicles", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
  globalThis.fetch = async (input) => {
    if (String(input).endsWith("/auth/v1/user")) {
      return json({ id: "88888888-8888-4888-8888-888888888888", email: "intruder@taxiya.test", email_confirmed_at: null });
    }
    throw new Error("Admin data must not be accessed");
  };
  try {
    const response = await reviewDriverVerification(request("https://taxiya.test/api/admin/driver-verification", {
      action: "review_vehicle", vehicle_id: vehicleId, decision: "approved",
    }, { authorization: "Bearer user-token" }));
    assert.equal(response.status, 403);
  } finally {
    restoreEnv();
  }
});


test("Selecting VTC does not query or expose pre-contract live vehicle positions", async () => {
  configureEnv();
  let locationsQueried = false;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
    if (url.includes("/rest/v1/profiles?select=role")) return json([{ role: "passenger" }]);
    if (url.includes("/rest/v1/vehicle_locations?")) locationsQueried = true;
    throw new Error("VTC map must not query vehicle locations: " + url);
  };
  try {
    const response = await nearbyVehicles(new Request(
      "https://taxiya.test/api/vehicles/nearby?lat=37.3891&lng=-5.9845&province=Sevilla&service=vtc",
      { headers: { authorization: "Bearer passenger-token" } },
    ));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { vehicles: [], count: 0 });
    assert.equal(locationsQueried, false);
  } finally {
    restoreEnv();
  }
});


test("Tampered or cross-passenger VTC quotes cannot create a trip", async () => {
  configureEnv();
  let tripCreated = false;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
    if (url.includes("/rest/v1/profiles?select=role,stripe_customer_id")) {
      return json([{ role: "passenger", stripe_customer_id: "cus_test_passenger", stripe_default_payment_method_id: "pm_test_card" }]);
    }
    if (url.includes("/rest/v1/rpc/has_unrated_trip")) return json(unratedTrip);
    if (url.includes("/rest/v1/trips?on_conflict=id") && init.method === "POST") tripCreated = true;
    throw new Error("Quote verification must stop before trip creation: " + url);
  };
  try {
    const response = await createTrip(request("https://taxiya.test/api/trips/book", {
      action: "create", quote_token: "eyJmb28iOiJiYXIifQ.invalid-signature",
    }, { authorization: "Bearer passenger-token" }));
    assert.equal(response.status, 409);
    assert.equal(tripCreated, false);
  } finally {
    restoreEnv();
  }
});

test("Taxi booking rejects coordinates outside the permitted geographic range", async () => {
  configureEnv();
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
    if (url.includes("/rest/v1/profiles?select=role,stripe_customer_id")) {
      return json([{ role: "passenger", stripe_customer_id: "cus_test_passenger", stripe_default_payment_method_id: "pm_test_card" }]);
    }
    throw new Error("Invalid GPS coordinates must be rejected before writes");
  };
  try {
    const response = await createTrip(request("https://taxiya.test/api/trips/book", {
      action: "taxi_create", request_id: tripId, service_type: "taxi",
      pickup_address: "Sevilla", destination_address: "Madrid",
      pickup_province: "Sevilla", pickup_latitude: 95, pickup_longitude: -5,
    }, { authorization: "Bearer passenger-token" }));
    assert.equal(response.status, 400);
  } finally {
    restoreEnv();
  }
});


test("GPS province verification blocks a booking when the selected province is false", async () => {
  configureEnv();
  let tripCreated = false;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
    if (url.includes("/rest/v1/profiles?select=role,stripe_customer_id")) {
      return json([{ role: "passenger", stripe_customer_id: "cus_test_passenger", stripe_default_payment_method_id: "pm_test_card" }]);
    }
    if (url.includes("maps.googleapis.com/maps/api/geocode/json")) {
      return json({ status: "OK", results: [{ address_components: [
        { long_name: "Madrid", short_name: "Madrid", types: ["administrative_area_level_2"] },
        { long_name: "España", short_name: "ES", types: ["country"] },
      ] }] });
    }
    if (url.includes("/rest/v1/rpc/has_unrated_trip")) return json(unratedTrip);
    if (url.includes("/rest/v1/trips?on_conflict=id") && init.method === "POST") tripCreated = true;
    throw new Error("Province mismatch must stop trip creation: " + url);
  };
  try {
    const response = await createTrip(request("https://taxiya.test/api/trips/book", {
      action: "taxi_create", request_id: tripId, service_type: "taxi",
      pickup_address: "Sevilla", destination_address: "Madrid",
      pickup_province: "Sevilla", pickup_latitude: 40.4168, pickup_longitude: -3.7038,
    }, { authorization: "Bearer passenger-token" }));
    assert.equal(response.status, 422);
    assert.equal(tripCreated, false);
  } finally {
    restoreEnv();
  }
});


test("TAXIYA commission and vehicle compliance policy are centralized", () => {
  assert.equal(PLATFORM_COMMISSION_BPS, 500);
  assert.deepEqual(PUBLIC_MAP_SERVICE_TYPES, ["taxi"]);
  assert.ok(DRIVER_REQUIRED_DOCUMENTS.taxi.includes("taxi_license"));
  assert.ok(!DRIVER_REQUIRED_DOCUMENTS.taxi.includes("vtc_authorization"));
  assert.ok(DRIVER_REQUIRED_DOCUMENTS.vtc.includes("vtc_authorization"));
  assert.ok(!DRIVER_REQUIRED_DOCUMENTS.vtc.includes("taxi_license"));
});


test("Health endpoint reports legal and regional launch blockers instead of claiming readiness", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "" });
  globalThis.fetch = async (input) => String(input).includes("/rest/v1/profiles?select=id&limit=1") ? json([]) : Promise.reject(new Error("Unexpected health probe"));
  try {
    const response = await healthStatus();
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.status, "degraded");
    assert.equal(result.launchConfigurationComplete, false);
    assert.ok(result.launchBlockers.some((item) => item.includes("TAXIYA_LEGAL_ENTITY_NAME")));
    assert.ok(result.launchBlockers.some((item) => item.includes("TAXIYA_CANCELLATION_FEE_APPROVED")));
    assert.ok(result.launchBlockers.some((item) => item.includes("VTC_TARIFFS_JSON")));
    assert.equal(result.features.pickupProvinceVerification, true);
  } finally {
    restoreEnv();
  }
});

test("Health endpoint only clears configuration gate when all 16 VTC tariffs and legal sign-off are present", async () => {
  const tariffs = Object.fromEntries(launchProvinces.map((province) => [province, {
    base_fare_cents: 300, per_km_cents: 120, per_minute_cents: 20, minimum_fare_cents: 500,
  }]));
  configureEnv({
    TAXIYA_ADMIN_EMAILS: "admin@taxiya.test",
    TAXIYA_LEGAL_ENTITY_NAME: "TAXIYA TEST SL",
    TAXIYA_LEGAL_NIF: "B12345678",
    TAXIYA_LEGAL_ADDRESS: "Calle de prueba 1, Madrid, España",
    TAXIYA_LEGAL_EMAIL: "legal@taxiya.test",
    TAXIYA_PRIVACY_POLICY_VERSION: "1.0",
    TAXIYA_TERMS_VERSION: "1.0",
    TAXIYA_LEGAL_REVIEW_APPROVED: "true",
    TAXIYA_CANCELLATION_FEE_APPROVED: "true",
    NEXT_PUBLIC_CANCELLATION_FEE_ENABLED: "true",
    VERCEL_ENV: "preview",
    NEXT_PUBLIC_MAP_TILE_URL: "https://tiles.example.test/{z}/{x}/{y}.png",
    NEXT_PUBLIC_MAP_ATTRIBUTION: "Map provider attribution",
    VTC_TARIFFS_JSON: JSON.stringify(tariffs),
  });
  globalThis.fetch = async (input) => String(input).includes("/rest/v1/profiles?select=id&limit=1") ? json([]) : Promise.reject(new Error("Unexpected health probe"));
  try {
    const response = await healthStatus();
    const result = await response.json();
    assert.equal(result.launchConfigurationComplete, true, JSON.stringify(result.launchBlockers));
    assert.deepEqual(result.launchBlockers, []);
    assert.equal(result.configuredVtcProvinces.length, 52);
  } finally {
    restoreEnv();
  }
});


test("Stripe partial refund webhook records cumulative refund and tolerates retries", async () => {
  configureEnv();
  const recordedAmounts = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes("/rest/v1/trip_payments?select=id,amount_cents,payment_status&provider_payment_id=")) {
      return json([{ id: "payment_test_1", amount_cents: 12000, payment_status: "paid" }]);
    }
    if (url.includes("/rest/v1/rpc/record_stripe_refund") && init.method === "POST") {
      recordedAmounts.push(JSON.parse(init.body).p_amount_refunded);
      return json(true);
    }
    throw new Error("Unexpected request: " + url);
  };
  try {
    const event = {
      type: "charge.refunded",
      data: { object: {
        id: "ch_test_refund", object: "charge", payment_intent: "pi_test_refund",
        amount: 12000, amount_refunded: 3000, currency: "eur",
      } },
    };
    const payload = JSON.stringify(event);
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", process.env.STRIPE_WEBHOOK_SECRET)
      .update(timestamp + "." + payload, "utf8").digest("hex");
    const makeRequest = () => new Request("https://taxiya.test/api/stripe/webhook", {
      method: "POST",
      headers: { "content-type": "application/json", "stripe-signature": "t=" + timestamp + ",v1=" + signature },
      body: payload,
    });
    const first = await stripeWebhook(makeRequest());
    const retry = await stripeWebhook(makeRequest());
    assert.equal(first.status, 200);
    assert.equal(retry.status, 200);
    assert.deepEqual(recordedAmounts, [3000, 3000]);
  } finally {
    restoreEnv();
  }
});

test("Taximeter webhook accepts a valid signed event and delegates replay protection to the database", async () => {
  configureEnv();
  const meterSecret = "taxiya-test-meter-secret-with-more-than-32-characters";
  let rpcPayload;
  let replay = false;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes("/rest/v1/taximeter_devices?")) {
      return json([{ provider: "spartan_titan", webhook_secret: meterSecret, active_trip_id: tripId }]);
    }
    if (url.includes("/rest/v1/rpc/record_verified_taximeter_reading")) {
      rpcPayload = JSON.parse(init.body);
      if (replay && JSON.parse(init.body).p_fare_cents === 1234) return json("duplicate");
      if (replay) return new Response("Taximeter event identifier was already used", { status: 409 });
      return json("recorded");
    }
    throw new Error("Unexpected request: " + url);
  };
  try {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const event = {
      provider: "spartan_titan", event_id: "meter-event-0001", trip_id: tripId,
      state: "stopped", fare_cents: 1234, currency: "EUR",
      started_at: new Date(Date.now() - 600000).toISOString(),
      ended_at: new Date().toISOString(),
    };
    const payload = JSON.stringify(event);
    const signature = createHmac("sha256", meterSecret).update(timestamp + "." + payload).digest("hex");
    const makeRequest = (sig = signature) => new Request("https://taxiya.test/api/taximeter/webhook", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-taxiya-device-id": "meter-001",
        "x-taxiya-timestamp": timestamp,
        "x-taxiya-signature": sig,
      },
      body: payload,
    });
    const accepted = await taximeterWebhook(makeRequest());
    assert.equal(accepted.status, 200);
    assert.equal(rpcPayload.p_provider_event_id, "meter-event-0001");
    assert.equal(rpcPayload.p_fare_cents, 1234);
    replay = true;
    const duplicate = await taximeterWebhook(makeRequest());
    assert.equal(duplicate.status, 200);
    assert.deepEqual(await duplicate.json(), { accepted: true, result: "duplicate" });

    const alteredEvent = { ...event, fare_cents: 1235 };
    const alteredPayload = JSON.stringify(alteredEvent);
    const alteredSignature = createHmac("sha256", meterSecret).update(timestamp + "." + alteredPayload).digest("hex");
    const altered = await taximeterWebhook(new Request("https://taxiya.test/api/taximeter/webhook", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-taxiya-device-id": "meter-001",
        "x-taxiya-timestamp": timestamp,
        "x-taxiya-signature": alteredSignature,
      },
      body: alteredPayload,
    }));
    assert.equal(altered.status, 409);
  } finally {
    restoreEnv();
  }
});

test("Taximeter webhook rejects expired signatures before accessing the device registry", async () => {
  configureEnv();
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("Device registry must not be queried"); };
  try {
    const stale = String(Math.floor(Date.now() / 1000) - 600);
    const response = await taximeterWebhook(new Request("https://taxiya.test/api/taximeter/webhook", {
      method: "POST",
      headers: {
        "x-taxiya-device-id": "meter-001",
        "x-taxiya-timestamp": stale,
        "x-taxiya-signature": "0".repeat(64),
      },
      body: "{}",
    }));
    assert.equal(response.status, 401);
    assert.equal(called, false);
  } finally {
    restoreEnv();
  }
});


test("Cancellation fee uses a new Stripe idempotency key only when the saved card changes", async () => {
  configureEnv({ TAXIYA_CANCELLATION_FEE_APPROVED: "true" });
  const keys = [];
  let paymentMethod = "pm_test_old";
  let cancellationStatus = "pending";
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
    if (url.includes("/rest/v1/rpc/cancel_my_trip_request")) {
      assert.equal(JSON.parse(init.body).p_apply_cancellation_fee, true);
      return json({ cancelled: true, fee_required: true, fee_status: cancellationStatus });
    }
    if (url.includes("/rest/v1/profiles?select=stripe_customer_id")) {
      return json([{ stripe_customer_id: "cus_test_passenger", stripe_default_payment_method_id: paymentMethod }]);
    }
    if (url.endsWith("/v1/payment_intents") && init.method === "POST") {
      keys.push(new Headers(init.headers).get("Idempotency-Key"));
      const form = new URLSearchParams(init.body);
      assert.equal(form.get("amount"), "500");
      assert.equal(form.get("currency"), "eur");
      assert.equal(form.get("payment_method"), paymentMethod);
      return json({ id: "pi_test_cancel_" + paymentMethod, status: "succeeded" });
    }
    if (url.includes("/rest/v1/trips?id=eq.") && init.method === "PATCH") {
      const update = JSON.parse(init.body);
      assert.equal(update.cancellation_fee_status, "paid");
      return json([{ id: tripId }]);
    }
    throw new Error("Unexpected request: " + url);
  };
  try {
    const first = await cancelTrip(request("https://taxiya.test/api/trips/cancel", { trip_id: tripId, confirm_fee: true }, {
      authorization: "Bearer passenger-token",
    }));
    assert.equal(first.status, 200);
    cancellationStatus = "failed";
    paymentMethod = "pm_test_new";
    const retry = await cancelTrip(request("https://taxiya.test/api/trips/cancel", { trip_id: tripId, confirm_fee: true }, {
      authorization: "Bearer passenger-token",
    }));
    assert.equal(retry.status, 200);
    assert.equal(keys.length, 2);
    assert.notEqual(keys[0], keys[1]);
    assert.ok(keys[0].includes("pm_test_old"));
    assert.ok(keys[1].includes("pm_test_new"));
  } finally {
    restoreEnv();
  }
});


test("Cancellation remains available but does not charge the EUR 5 fee before explicit approval", async () => {
  configureEnv({ TAXIYA_CANCELLATION_FEE_APPROVED: "false" });
  let stripeCalled = false;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
    if (url.includes("/rest/v1/rpc/cancel_my_trip_request")) {
      assert.equal(JSON.parse(init.body).p_apply_cancellation_fee, false);
      return json({ cancelled: true, fee_required: false, fee_status: "none" });
    }
    if (url.includes("api.stripe.com")) stripeCalled = true;
    throw new Error("No card or Stripe call should be needed when fee is disabled: " + url);
  };
  try {
    const response = await cancelTrip(request("https://taxiya.test/api/trips/cancel", { trip_id: tripId }, {
      authorization: "Bearer passenger-token",
    }));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { cancelled: true, fee_charged: false, fee_cents: 0 });
    assert.equal(stripeCalled, false);
  } finally {
    restoreEnv();
  }
});


test("Vehicle map independently rejects stale GPS and vehicles outside the 15 km radius", async () => {
  for (const mode of ["stale", "outside-radius"]) {
    configureEnv();
    let vehicleQueryCalled = false;
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
      if (url.includes("/rest/v1/profiles?select=role")) return json([{ role: "passenger" }]);
      if (url.includes("/rest/v1/vehicle_locations?")) {
        return json([{
          vehicle_id: vehicleId, driver_id: driverId,
          latitude: mode === "stale" ? 37.3891 : 37.54,
          longitude: -5.9845,
          updated_at: mode === "stale" ? new Date(Date.now() - 180_000).toISOString() : new Date().toISOString(),
        }]);
      }
      if (url.includes("/rest/v1/vehicles?")) {
        vehicleQueryCalled = true;
        return json([{ id: vehicleId, driver_id: driverId, service_type: "taxi", make: "Test", model: "Taxi", service_province: "Sevilla" }]);
      }
      throw new Error("Unexpected request: " + url);
    };
    try {
      const response = await nearbyVehicles(new Request(
        "https://taxiya.test/api/vehicles/nearby?lat=37.3891&lng=-5.9845&province=Sevilla&service=all",
        { headers: { authorization: "Bearer passenger-token" } },
      ));
      assert.equal(response.status, 200);
      assert.equal((await response.json()).count, 0, mode);
      assert.equal(vehicleQueryCalled, mode === "outside-radius", mode);
    } finally {
      restoreEnv();
    }
  }
});


const approvalDriverId = "99999999-9999-4999-8999-999999999999";
const permitDocumentId = "66666666-6666-4666-8666-666666666666";
const permitAuthorizationId = "88888888-8888-4888-8888-888888888888";
function permitForm(overrides = {}) {
  return {
    document_id: permitDocumentId, numero_autorizacion: "T-123", organismo_emisor: "Ayuntamiento de Madrid",
    municipio: "Madrid", provincia: "Madrid", comunidad_autonoma: "Comunidad de Madrid",
    fecha_expedicion: "2020-01-01", fecha_caducidad: "2099-12-31", validity_type: "fixed",
    holder_name: "Test Driver", holder_relation: "driver", ...overrides,
  };
}
function approvalMock({ itvExpires = "2099-01-01", withDgt = true, holderDocs = false, serviceType = "taxi", permitExpiry = "2099-12-31", validityType = "fixed", badPermitOwner = false, badPermitVehicle = false, failedPermitWrite = false, existing = null, missingHolderFile = false, failedVehicleWrite = false } = {}) {
  const permitType = serviceType === "taxi" ? "taxi_license" : "vtc_authorization";
  const types = ["driver_identity", "driving_license", permitType, "vehicle_registration", "insurance", "itv", ...(withDgt ? ["dgt_driver_record"] : []), ...(holderDocs ? ["holder_identity", "holder_authorization"] : [])];
  const docs = types.map((type, i) => ({
    id: type === permitType ? permitDocumentId : "11111111-1111-4111-8111-" + String(i).padStart(12, "0"),
    document_type: type, owner_id: type === permitType && badPermitOwner ? passengerId : approvalDriverId,
    vehicle_id: type === permitType && badPermitVehicle ? tripId : vehicleId,
    storage_path: approvalDriverId + "/" + vehicleId + "/" + type + ".pdf",
    expires_on: type === "itv" ? itvExpires : type === permitType ? permitExpiry : "2099-12-31",
    validity_type: type === permitType ? validityType : "fixed",
    issued_on: "2020-01-01",
  }));
  let vehicleUpdated = false, permitWritten = false, savedPermit = existing, savedVehicle = null;
  const fetchMock = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: "77777777-7777-4777-8777-777777777777", email: "admin@taxiya.test", email_confirmed_at: new Date().toISOString() });
    if (url.includes("/rest/v1/vehicles?select=id,driver_id,service_type")) {
      assert.doesNotMatch(url, /permit_holder_name|permit_issuing_authority|permit_valid_until/);
      return json([{ id: vehicleId, driver_id: approvalDriverId, service_type: serviceType, verification_status: "pending", permit_reference: "T-123", service_province: "Madrid" }]);
    }
    if (url.includes("/rest/v1/documents?select=document_type")) return json(docs);
    if (url.includes("/storage/v1/object/sign/")) {
      if (missingHolderFile && url.includes("holder_identity")) return json({ error: "missing" }, 404);
      return json({ signedURL: "/object/sign/x?token=t" });
    }
    if (url.includes("/rest/v1/vehicle_authorizations?select=")) {
      assert.equal(init.headers.Authorization, "Bearer service_test");
      return json(savedPermit ? [savedPermit] : []);
    }
    if (url.includes("/rest/v1/vehicle_authorizations") && ["POST", "PATCH"].includes(init.method)) {
      assert.equal(init.headers.Authorization, "Bearer service_test");
      permitWritten = true;
      if (failedPermitWrite) return json({ error: "conflict" }, 409);
      const record = JSON.parse(init.body);
      assert.equal(record.owner_id, approvalDriverId);
      assert.equal(record.vehicle_id, vehicleId);
      assert.equal(record.service_type, serviceType);
      assert.equal(record.document_id, permitDocumentId);
      assert.equal(record.review_status, "approved");
      savedPermit = { id: permitAuthorizationId, ...record };
      return json([savedPermit]);
    }
    if (url.includes("/rest/v1/vehicles?id=eq.") && init.method === "PATCH") {
      assert.ok(savedPermit, "database approval requires a saved official authorization");
      assert.match(url, /verification_status=eq.pending/);
      if (failedVehicleWrite) return json({ error: "vehicle update failed" }, 409);
      savedVehicle = JSON.parse(init.body);
      assert.equal(savedVehicle.verification_checklist.official_authorization_verified, true);
      assert.equal(savedVehicle.verification_checklist.official_authorization_id, savedPermit.id);
      assert.equal(savedVehicle.is_online, false);
      assert.equal(savedVehicle.is_available, false);
      vehicleUpdated = true;
      return json([{ id: vehicleId, verification_status: "approved" }]);
    }
    throw new Error("Unexpected request: " + url);
  };
  return { fetchMock, wasUpdated: () => vehicleUpdated, permitWritten: () => permitWritten, savedPermit: () => savedPermit, savedVehicle: () => savedVehicle };
}
async function approve(checklist = { local_compliance_verified: true }, authorization = permitForm()) {
  return reviewDriverVerification(request("https://taxiya.test/api/admin/driver-verification", {
    action: "review_vehicle", vehicle_id: vehicleId, decision: "approved", checklist, authorization,
  }, { authorization: "Bearer admin-token" }));
}

test("Approval succeeds when every required document, including DGT and ITV, is current", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
  const m = approvalMock({ itvExpires: "2099-01-01" });
  globalThis.fetch = m.fetchMock;
  try {
    assert.equal((await approve()).status, 200);
    assert.equal(m.wasUpdated(), true);
  } finally { restoreEnv(); }
});

test("Approval is blocked when the ITV has expired", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
  const m = approvalMock({ itvExpires: "2020-01-01" });
  globalThis.fetch = m.fetchMock;
  try {
    const response = await approve();
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /expired.*itv/i);
    assert.equal(m.wasUpdated(), false);
  } finally { restoreEnv(); }
});

test("Approval is blocked without the DGT driver record", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
  const m = approvalMock({ itvExpires: "2099-01-01", withDgt: false });
  globalThis.fetch = m.fetchMock;
  try {
    const response = await approve();
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /dgt_driver_record/);
    assert.equal(m.wasUpdated(), false);
  } finally { restoreEnv(); }
});

test("A licence registered to another person requires the holder documents", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
  let m = approvalMock({ itvExpires: "2099-01-01" });
  globalThis.fetch = m.fetchMock;
  try {
    const blocked = await approve({ local_compliance_verified: true }, permitForm({ holder_relation: "other" }));
    assert.equal(blocked.status, 409);
    assert.match((await blocked.json()).error, /holder_identity/);
    m = approvalMock({ itvExpires: "2099-01-01", holderDocs: true });
    globalThis.fetch = m.fetchMock;
    assert.equal((await approve({ local_compliance_verified: true }, permitForm({ holder_relation: "other" }))).status, 200);
  } finally { restoreEnv(); }
});

test("VTC indefinite authorization is saved with a null expiry and the approved permit scan", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
  const m = approvalMock({ serviceType: "vtc", permitExpiry: null, validityType: "indefinite" });
  globalThis.fetch = m.fetchMock;
  try {
    assert.equal((await approve(undefined, permitForm({ validity_type: "indefinite", fecha_caducidad: "" }))).status, 200);
    assert.equal(m.savedPermit().fecha_caducidad, null);
    assert.equal(m.savedPermit().service_type, "vtc");
    assert.equal(m.savedPermit().validity_type, "indefinite");
  } finally { restoreEnv(); }
});

test("Approval rejects missing, expired, mismatched and malformed official permits without writing", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
  try {
    const cases = [
      [{}, null],
      [{ permitExpiry: "2020-12-31" }, permitForm({ fecha_caducidad: "2020-12-31" })],
      [{}, permitForm({ document_id: tripId })],
      [{}, permitForm({ numero_autorizacion: "OTHER" })],
      [{}, permitForm({ provincia: "Alicante" })],
      [{}, permitForm({ fecha_expedicion: "2020-02-31" })],
      [{}, permitForm({ fecha_caducidad: "2098-01-01" })],
      [{}, permitForm({ validity_type: "indefinite", fecha_caducidad: "" })],
      [{}, permitForm({ holder_relation: "" })],
      [{ badPermitOwner: true }, permitForm()],
      [{ badPermitVehicle: true }, permitForm()],
      [{ holderDocs: true, missingHolderFile: true }, permitForm({ holder_relation: "other" })],
    ];
    for (const [options, form] of cases) {
      const m = approvalMock(options);
      globalThis.fetch = m.fetchMock;
      const response = await approve(undefined, form);
      assert.equal(response.status, 409, JSON.stringify([options, form, await response.json()]));
      assert.equal(m.permitWritten(), false);
      assert.equal(m.wasUpdated(), false);
    }
  } finally { restoreEnv(); }
});

test("Vehicle stays pending if saving the official permit fails", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
  const m = approvalMock({ failedPermitWrite: true });
  globalThis.fetch = m.fetchMock;
  try {
    assert.equal((await approve()).status, 409);
    assert.equal(m.wasUpdated(), false);
  } finally { restoreEnv(); }
});

test("Retry never rewrites an already approved matching permit", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
  let m = approvalMock({ failedVehicleWrite: true });
  globalThis.fetch = m.fetchMock;
  try {
    assert.equal((await approve()).status, 502);
    const saved = m.savedPermit();
    assert.ok(saved);
    assert.equal(m.wasUpdated(), false);
    m = approvalMock({ existing: saved });
    globalThis.fetch = m.fetchMock;
    assert.equal((await approve()).status, 200);
    assert.equal(m.permitWritten(), false);
    assert.equal(m.wasUpdated(), true);
    assert.equal(m.savedVehicle().verification_checklist.licence_holder_is_other, false);
  } finally { restoreEnv(); }
});

test("Existing approved conflicting permit is not overwritten", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
  const m = approvalMock({ existing: { id: permitAuthorizationId, owner_id: approvalDriverId, vehicle_id: vehicleId, service_type: "taxi", review_status: "approved", document_id: tripId } });
  globalThis.fetch = m.fetchMock;
  try {
    assert.equal((await approve()).status, 409);
    assert.equal(m.permitWritten(), false);
    assert.equal(m.wasUpdated(), false);
  } finally { restoreEnv(); }
});

test("Admin queue reads canonical authorizations using the server credential and live columns", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: "77777777-7777-4777-8777-777777777777", email: "admin@taxiya.test", email_confirmed_at: new Date().toISOString() });
    if (url.includes("/rest/v1/vehicles?select=")) {
      assert.doesNotMatch(url, /permit_holder_name|permit_issuing_authority|permit_valid_until/);
      return json([{ id: vehicleId, driver_id: approvalDriverId }]);
    }
    if (url.includes("/rest/v1/vehicle_authorizations?select=")) {
      assert.equal(init.headers.Authorization, "Bearer service_test");
      assert.match(url, /numero_autorizacion,organismo_emisor/);
      return json([{ id: permitAuthorizationId, vehicle_id: vehicleId, validity_type: "indefinite" }]);
    }
    if (url.includes("/rest/v1/documents?select=")) return json([]);
    throw new Error("Unexpected request: " + url);
  };
  try {
    const response = await getDriverVerification(new Request("https://taxiya.test/api/admin/driver-verification", { headers: { authorization: "Bearer admin-token" } }));
    assert.equal(response.status, 200);
    assert.equal((await response.json()).authorizations[0].id, permitAuthorizationId);
  } finally { restoreEnv(); }
});

test("Vehicle approval remains blocked when any required Taxi document is missing", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
  let vehicleUpdated = false;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) {
      return json({ id: "77777777-7777-4777-8777-777777777777", email: "admin@taxiya.test", email_confirmed_at: new Date().toISOString() });
    }
    if (url.includes("/rest/v1/vehicles?select=id,driver_id,service_type")) {
      return json([{ id: vehicleId, driver_id: "99999999-9999-4999-8999-999999999999", service_type: "taxi", verification_status: "pending", permit_reference: "T-123", service_province: "Madrid" }]);
    }
    if (url.includes("/rest/v1/documents?select=document_type")) return json([
      { document_type: "driver_identity" },
      { document_type: "driving_license" },
      { document_type: "taxi_license" },
      { document_type: "vehicle_registration" },
      { document_type: "insurance" },
    ]);
    if (url.includes("/rest/v1/vehicles?id=eq.") && init.method === "PATCH") vehicleUpdated = true;
    throw new Error("Unexpected request: " + url);
  };
  try {
    const response = await reviewDriverVerification(request("https://taxiya.test/api/admin/driver-verification", {
      action: "review_vehicle", vehicle_id: vehicleId, decision: "approved",
      checklist: { local_compliance_verified: true },
    }, { authorization: "Bearer admin-token" }));
    assert.equal(response.status, 409);
    assert.equal(vehicleUpdated, false);
  } finally {
    restoreEnv();
  }
});


test("Taxi booking without a Google key checks the province with OpenStreetMap and refuses a mismatch", async () => {
  configureEnv({ GOOGLE_MAPS_SERVER_API_KEY: "" });
  let tripCreated = false;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
    if (url.includes("/rest/v1/profiles?select=role,stripe_customer_id")) {
      return json([{ role: "passenger", stripe_customer_id: "cus_test_passenger", stripe_default_payment_method_id: "pm_test_card" }]);
    }
    if (url.includes("/rest/v1/rpc/has_unrated_trip")) return json(unratedTrip);
    if (url.includes("/rest/v1/trips?on_conflict=id") && init.method === "POST") tripCreated = true;
    if (url.startsWith("https://nominatim.openstreetmap.org/reverse")) {
      return json({ address: { country_code: "es", state: "Comunidad de Madrid", province: "Madrid" } });
    }
    throw new Error("unexpected fetch " + url);
  };
  try {
    const response = await createTrip(request("https://taxiya.test/api/trips/book", {
      action: "taxi_create", request_id: tripId, service_type: "taxi",
      pickup_address: "Puerta del Sol, Madrid", destination_address: "Atocha, Madrid",
      pickup_province: "Barcelona", pickup_latitude: 40.4168, pickup_longitude: -3.7038,
    }, { authorization: "Bearer passenger-token" }));
    assert.equal(response.status, 422);
    assert.equal(tripCreated, false);
  } finally {
    restoreEnv();
  }
});

test("VTC quotes are rejected when the pickup province has no approved tariff", async () => {
  configureEnv({ VTC_TARIFFS_JSON: JSON.stringify({
    Madrid: { base_fare_cents: 300, per_km_cents: 120, per_minute_cents: 20, minimum_fare_cents: 500 },
  }) });
  let externalMapsCalled = false;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
    if (url.includes("/rest/v1/profiles?select=role,stripe_customer_id")) {
      return json([{ role: "passenger", stripe_customer_id: "cus_test_passenger", stripe_default_payment_method_id: "pm_test_card" }]);
    }
    if (url.includes("maps.googleapis.com")) externalMapsCalled = true;
    throw new Error("No tariff means no route calculation");
  };
  try {
    const response = await createTrip(request("https://taxiya.test/api/trips/book", {
      action: "quote", service_type: "vtc",
      pickup_address: "Alicante", destination_address: "Valencia",
      pickup_province: "Alicante", pickup_latitude: 38.3452, pickup_longitude: -0.481,
    }, { authorization: "Bearer passenger-token" }));
    assert.equal(response.status, 503);
    assert.equal(externalMapsCalled, false);
  } finally {
    restoreEnv();
  }
});


test("Stripe Connect creates one Spanish Express payout account with transfer capability", async () => {
  configureEnv();
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) {
      return json({ id: driverId, email: "driver@taxiya.test", email_confirmed_at: new Date().toISOString() });
    }
    if (url.includes("/rest/v1/profiles?select=id,role,stripe_account_id")) {
      return json([{ id: driverId, role: "driver", stripe_account_id: null }]);
    }
    if (url.endsWith("/v1/accounts") && init.method === "POST") {
      const form = new URLSearchParams(init.body);
      calls.push({
        key: new Headers(init.headers).get("Idempotency-Key"),
        type: form.get("type"), country: form.get("country"),
        transfers: form.get("capabilities[transfers][requested]"),
        businessType: form.get("business_type"),
      });
      return json({ id: "acct_test_taxiya_driver" });
    }
    if (url.includes("/rest/v1/profiles?id=eq.") && init.method === "PATCH") {
      assert.deepEqual(JSON.parse(init.body), { stripe_account_id: "acct_test_taxiya_driver" });
      return json([{ id: driverId, stripe_account_id: "acct_test_taxiya_driver" }]);
    }
    if (url.endsWith("/v1/account_links") && init.method === "POST") {
      const form = new URLSearchParams(init.body);
      assert.equal(form.get("account"), "acct_test_taxiya_driver");
      assert.equal(form.get("type"), "account_onboarding");
      return json({ url: "https://connect.stripe.test/onboarding" });
    }
    throw new Error("Unexpected request: " + url);
  };
  try {
    const response = await createConnectAccount(new Request("https://taxiya.test/api/stripe/connect", {
      method: "POST", headers: { authorization: "Bearer driver-token" },
    }));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { url: "https://connect.stripe.test/onboarding" });
    assert.deepEqual(calls, [{
      key: "taxiya-connect-" + driverId,
      type: "express", country: "ES", transfers: "true", businessType: "individual",
    }]);
  } finally {
    restoreEnv();
  }
});

test("Stripe Connect status requires a driver and confirms both payouts and transfers", async () => {
  configureEnv();
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: driverId });
    if (url.includes("/rest/v1/profiles?select=role,stripe_account_id")) {
      return json([{ role: "driver", stripe_account_id: "acct_test_taxiya_driver" }]);
    }
    if (url.endsWith("/v1/accounts/acct_test_taxiya_driver")) {
      return json({ payouts_enabled: true, details_submitted: true, capabilities: { transfers: "active" } });
    }
    throw new Error("Unexpected request: " + url);
  };
  try {
    const response = await getConnectStatus(new Request("https://taxiya.test/api/stripe/connect/status", {
      headers: { authorization: "Bearer driver-token" },
    }));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      payouts_enabled: true, details_submitted: true, transfers_active: true,
    });
  } finally {
    restoreEnv();
  }
});


test("Closed beta gate rejects wrong access keys without setting a session cookie", async () => {
  configureEnv({ TAXIYA_BETA_ACCESS_KEY: "test-beta-access-key-with-at-least-32-characters" });
  process.env.NODE_ENV = "test";
  delete process.env.TAXIYA_PUBLIC_LAUNCH_APPROVED;
  try {
    const response = await betaAccess(request("https://taxiya.test/api/beta-access", { access_key: "wrong-key" }));
    assert.equal(response.status, 401);
    assert.equal(response.headers.get("set-cookie"), null);
  } finally {
    restoreEnv();
  }
});

test("Passenger authentication pages are available with Supabase configured and card setup stays preview-only", () => {
  configureEnv();
  try {
    for (const path of ["/login", "/register"]) {
      assert.equal(closedBetaProxy(new Request("https://taxiya.test" + path)).status, 200);
    }
    assert.equal(closedBetaProxy(new Request("https://taxiya.test/api/stripe/setup-card", { method: "POST" })).status, 200);
    // App APIs are open unless the emergency switch is on.
    assert.equal(closedBetaProxy(new Request("https://taxiya.test/api/trips/book", { method: "POST" })).status, 200);
    process.env.TAXIYA_API_LOCKED = "true";
    assert.equal(closedBetaProxy(new Request("https://taxiya.test/api/trips/book", { method: "POST" })).status, 423);
    delete process.env.TAXIYA_API_LOCKED;

    process.env.STRIPE_SECRET_KEY = "sk_live_not_allowed";
    assert.equal(closedBetaProxy(new Request("https://taxiya.test/api/stripe/setup-card", { method: "POST" })).status, 423);

    process.env.STRIPE_SECRET_KEY = "sk_test_allowed_only_in_preview";
    process.env.VERCEL_ENV = "production";
    assert.equal(closedBetaProxy(new Request("https://taxiya.test/login")).status, 200);
    assert.equal(closedBetaProxy(new Request("https://taxiya.test/api/stripe/setup-card", { method: "POST" })).status, 423);
  } finally {
    restoreEnv();
  }
});

test("Pages stay visible, app APIs open, emergency lock disables them", () => {
  configureEnv();
  try {
  const previewPage = closedBetaProxy(new Request("https://taxiya.test/"));
  assert.equal(previewPage.status, 200);

  for (const path of ["/login", "/register"]) {
    assert.equal(closedBetaProxy(new Request("https://taxiya.test" + path)).status, 200);
  }
  const disabledBetaPage = closedBetaProxy(new Request("https://taxiya.test/beta-access"));
  assert.equal(disabledBetaPage.status, 307);
  assert.equal(disabledBetaPage.headers.get("location"), "https://taxiya.test/");

  assert.equal(closedBetaProxy(new Request("https://taxiya.test/api/driver/documents")).status, 200);
  process.env.TAXIYA_API_LOCKED = "true";
  const disabledApi = closedBetaProxy(new Request("https://taxiya.test/api/trips/book", { method: "POST" }));
  assert.equal(disabledApi.status, 423);
  assert.equal(closedBetaProxy(new Request("https://taxiya.test/api/stripe/webhook", { method: "POST" })).status, 200);
  delete process.env.TAXIYA_API_LOCKED;

  const health = closedBetaProxy(new Request("https://taxiya.test/api/health"));
  assert.equal(health.status, 200);

  const stripeWebhookResponse = closedBetaProxy(new Request("https://taxiya.test/api/stripe/webhook", { method: "POST" }));
  assert.equal(stripeWebhookResponse.status, 200);
  } finally {
    restoreEnv();
  }
});

test("Rate limiter allows the limit, then answers 429 with Retry-After, and separates clients", () => {
  resetRateLimitsForTests();
  const req = (ip, token) => new Request("https://taxiya.test/x", { headers: { "x-forwarded-for": ip, authorization: "Bearer " + token } });
  assert.equal(rateLimit(req("1.1.1.1", "aaaaaaaaaaaaaaaaaaaaaaaaaaaa"), "demo", 2, 60_000), null);
  assert.equal(rateLimit(req("1.1.1.1", "aaaaaaaaaaaaaaaaaaaaaaaaaaaa"), "demo", 2, 60_000), null);
  const blocked = rateLimit(req("1.1.1.1", "aaaaaaaaaaaaaaaaaaaaaaaaaaaa"), "demo", 2, 60_000);
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get("Retry-After")) >= 1);
  assert.equal(rateLimit(req("2.2.2.2", "bbbbbbbbbbbbbbbbbbbbbbbbbbbb"), "demo", 2, 60_000), null);
  assert.equal(rateLimit(req("1.1.1.1", "aaaaaaaaaaaaaaaaaaaaaaaaaaaa"), "other", 2, 60_000), null);
  resetRateLimitsForTests();
});

test("Driver earnings summary groups days, applies 5% numbers as given and totals payouts by status", () => {
  const rows = [
    { day: "2026-12-17", trips: 2, gross_cents: 10000, commission_cents: 500, net_cents: 9500 },
    { day: "2026-12-14", trips: 1, gross_cents: 4000, commission_cents: 200, net_cents: 3800 },
    { day: "2026-11-01", trips: 5, gross_cents: 50000, commission_cents: 2500, net_cents: 47500 },
  ];
  const summary = summarizeEarnings(rows, "2026-12-17");
  assert.deepEqual(summary.today, { trips: 2, gross: 10000, commission: 500, net: 9500 });
  assert.equal(summary.week.net, 13300);
  assert.equal(summary.month.trips, 3);
  const totals = payoutTotals([
    { trip_id: "a", amount_cents: 9500, status: "awaiting_rating", created_at: "x" },
    { trip_id: "b", amount_cents: 3800, status: "released", created_at: "x" },
    { trip_id: "c", amount_cents: 100, status: "paid", created_at: "x" },
  ]);
  assert.deepEqual(totals, { awaitingRating: 9500, released: 3800, paid: 100 });
  assert.match(formatEuro(9500, "es-ES"), /95,00/);
});

test("Admin suspends and lifts a driver with an audit trail; non-admins and bad input are refused", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
  const adminId = "77777777-7777-4777-8777-777777777777";
  const driver = "99999999-9999-4999-8999-999999999999";
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    calls.push((init.method || "GET") + " " + url);
    if (url.endsWith("/auth/v1/user")) {
      const token = (init.headers?.Authorization || "").replace("Bearer ", "");
      return token === "admin-token"
        ? json({ id: adminId, email: "admin@taxiya.test", email_confirmed_at: new Date().toISOString() })
        : json({ id: driver, email: "driver@taxiya.test", email_confirmed_at: new Date().toISOString() });
    }
    if (url.includes("/rest/v1/profiles?select=id&id=eq.")) return json([{ id: driver }]);
    if (url.includes("/rest/v1/driver_suspensions") && init.method === "POST") {
      const row = JSON.parse(init.body);
      assert.equal(row.created_by, adminId);
      assert.equal(row.reason, "expired_documents");
      return json([{ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", ...row }]);
    }
    if (url.includes("/rest/v1/driver_suspensions?id=eq.") && init.method === "PATCH") {
      const row = JSON.parse(init.body);
      assert.equal(row.lifted_by, adminId);
      assert.ok(row.lift_note.length >= 3);
      return json([{ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" }]);
    }
    throw new Error("Unexpected request: " + url);
  };
  const post = (token, body) => changeSuspension(request("https://taxiya.test/api/admin/driver-suspensions", body, { authorization: "Bearer " + token }));
  try {
    resetRateLimitsForTests();
    assert.equal((await post("driver-token", { action: "suspend", driver_id: driver, reason: "complaints" })).status, 403);
    assert.equal((await post("admin-token", { action: "suspend", driver_id: "not-a-uuid", reason: "complaints" })).status, 400);
    assert.equal((await post("admin-token", { action: "suspend", driver_id: driver, reason: "because" })).status, 400);
    assert.equal((await post("admin-token", { action: "suspend", driver_id: driver, reason: "expired_documents", ends_at: "2020-01-01" })).status, 400);
    assert.equal((await post("admin-token", { action: "suspend", driver_id: driver, reason: "expired_documents", note: "ITV expired" })).status, 200);
    assert.equal((await post("admin-token", { action: "lift", suspension_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", lift_note: "" })).status, 400);
    assert.equal((await post("admin-token", { action: "lift", suspension_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", lift_note: "New ITV approved" })).status, 200);
    const unauthenticated = await listSuspensions(new Request("https://taxiya.test/api/admin/driver-suspensions"));
    assert.equal(unauthenticated.status, 401);
  } finally {
    restoreEnv();
  }
});

test("Account deletion request: needs login and confirmation, is blocked by an active ride, and is idempotent", async () => {
  configureEnv();
  resetRateLimitsForTests();
  const me = "44444444-4444-4444-8444-444444444444";
  let activeRide = false;
  let duplicate = false;
  let stored = null;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: me, email: "me@taxiya.test" });
    if (url.includes("/rest/v1/trips?select=id&or=")) return json(activeRide ? [{ id: "t1" }] : []);
    if (url.includes("/rest/v1/account_deletion_requests") && init.method === "POST") {
      if (duplicate) return new Response("{}", { status: 409 });
      stored = JSON.parse(init.body);
      return json([{ id: "r1" }]);
    }
    throw new Error("Unexpected request: " + url);
  };
  const post = (body, token = "me-token") => requestAccountDeletion(request("https://taxiya.test/api/account/delete-request", body, token ? { authorization: "Bearer " + token } : {}));
  try {
    assert.equal((await post({ confirm: true }, "")).status, 401);
    assert.equal((await post({})).status, 400);
    activeRide = true;
    const blocked = await post({ confirm: true });
    assert.equal(blocked.status, 409);
    assert.equal((await blocked.json()).code, "ACTIVE_TRIP");
    assert.equal(stored, null);
    activeRide = false;
    const ok = await post({ confirm: true });
    assert.equal(ok.status, 200);
    assert.equal(stored.user_id, me);
    duplicate = true;
    const again = await post({ confirm: true });
    assert.equal(again.status, 200);
    assert.equal((await again.json()).already_requested, true);
  } finally {
    restoreEnv();
  }
});

test("Admin completes an account deletion: database anonymised, files, Stripe customer and login handled; active trip and non-admins refused", async () => {
  configureEnv({ TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
  resetRateLimitsForTests();
  const adminId = "77777777-7777-4777-8777-777777777777";
  const target = "55555555-5555-4555-8555-555555555555";
  const reqId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  let activeTrip = false;
  let stripeFails = false;
  let status = "pending";
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    calls.push((init.method || "GET") + " " + url);
    if (url.endsWith("/auth/v1/user")) {
      const token = (init.headers?.Authorization || "").replace("Bearer ", "");
      return token === "admin-token"
        ? json({ id: adminId, email: "admin@taxiya.test", email_confirmed_at: new Date().toISOString() })
        : json({ id: target, email: "user@taxiya.test", email_confirmed_at: new Date().toISOString() });
    }
    if (url.includes("/rest/v1/account_deletion_requests?select=id,user_id,status")) return json([{ id: reqId, user_id: target, status }]);
    if (url.endsWith("/rest/v1/rpc/account_deletion_plan")) {
      return json({ is_admin: false, active_trip: activeTrip, storage_paths: ["u/doc1.pdf"], stripe_customer_id: "cus_1", stripe_account_id: null });
    }
    if (url.endsWith("/rest/v1/rpc/complete_account_deletion")) {
      assert.equal(JSON.parse(init.body).p_admin_id, adminId);
      status = "completed";
      return new Response("", { status: 200 });
    }
    if (url.includes("/storage/v1/object/taxiya-driver-documents") && init.method === "DELETE") return json([]);
    if (url.startsWith("https://api.stripe.com/v1/customers/cus_1") && init.method === "DELETE") return stripeFails ? new Response("{}", { status: 500 }) : json({ deleted: true });
    if (url.includes("/auth/v1/admin/users/" + target) && init.method === "PUT") {
      const body = JSON.parse(init.body);
      assert.match(body.email, /@deleted\.invalid$/);
      assert.ok(body.ban_duration);
      return json({});
    }
    throw new Error("Unexpected request: " + url);
  };
  const post = (token, body) => processDeletion(request("https://taxiya.test/api/admin/account-deletions", body, { authorization: "Bearer " + token }));
  try {
    assert.equal((await post("user-token", { action: "complete", request_id: reqId })).status, 403);
    assert.equal((await post("admin-token", { action: "complete", request_id: "bad" })).status, 400);
    activeTrip = true;
    const blocked = await post("admin-token", { action: "complete", request_id: reqId });
    assert.equal(blocked.status, 409);
    assert.equal((await blocked.json()).code, "ACTIVE_TRIP");
    assert.equal(calls.some((c) => c.includes("complete_account_deletion")), false);
    activeTrip = false;
    stripeFails = true;
    const done = await post("admin-token", { action: "complete", request_id: reqId });
    assert.equal(done.status, 200);
    const result = await done.json();
    assert.deepEqual(result.warnings, ["STRIPE_CUSTOMER_NOT_REMOVED"]);
    assert.equal((await post("admin-token", { action: "complete", request_id: reqId })).status, 409);
  } finally {
    restoreEnv();
  }
});

test("Push token registration: login required, deleting accounts refused, language saved, unregister only own token", async () => {
  configureEnv();
  resetRateLimitsForTests();
  const me = "66666666-6666-4666-8666-666666666666";
  const longToken = "t".repeat(40);
  let deleting = false;
  const deletes = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return (init.headers?.Authorization || "") === "Bearer good" ? json({ id: me }) : new Response("{}", { status: 401 });
    if (url.includes("/rest/v1/account_deletion_requests?select=id&user_id=eq." + me)) return json(deleting ? [{ id: "r" }] : []);
    if (url.includes("/rest/v1/device_push_tokens?on_conflict=token")) {
      const row = JSON.parse(init.body);
      assert.equal(row.user_id, me);
      assert.equal(row.language, "ru");
      return new Response("", { status: 201 });
    }
    if (url.includes("/rest/v1/device_push_tokens?token=eq.") && init.method === "DELETE") { deletes.push(url); return new Response("", { status: 200 }); }
    throw new Error("Unexpected request: " + url);
  };
  const reg = (token, body) => registerPush(request("https://taxiya.test/api/push/register", body, token ? { authorization: "Bearer " + token } : {}));
  try {
    assert.equal((await reg(null, { token: longToken, platform: "android" })).status, 401);
    assert.equal((await reg("bad", { token: longToken, platform: "android" })).status, 401);
    assert.equal((await reg("good", { token: "short", platform: "android" })).status, 400);
    assert.equal((await reg("good", { token: longToken, platform: "windows" })).status, 400);
    assert.equal((await reg("good", { token: longToken, platform: "android", language: "ru" })).status, 200);
    deleting = true;
    assert.equal((await reg("good", { token: longToken, platform: "android", language: "ru" })).status, 409);
    assert.equal((await reg("good", { token: longToken, action: "unregister" })).status, 200);
    assert.ok(deletes[0].includes("user_id=eq." + me), "unregister only removes the caller's own token");
  } finally {
    restoreEnv();
  }
});

test("Push dispatcher: secret required, claims once, per-device results, retry on lookup failure, correct Firebase error handling", async () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
  configureEnv({ CRON_SECRET: "cron-secret-test", FCM_SERVICE_ACCOUNT_JSON: JSON.stringify({ client_email: "fcm@proj.iam.gserviceaccount.com", private_key: privateKey, project_id: "taxiya-proj" }) });
  const future = new Date(Date.now() + 120_000).toISOString();
  const claims = [
    { id: "o1", user_id: "u-ok", trip_id: "t1", kind: "new_offer", attempts: 1, claim_id: "c1", expires_at: future, delivered_tokens: [] },
    { id: "o2", user_id: "u-lookup-fails", trip_id: "t2", kind: "driver_arriving", attempts: 1, claim_id: "c2", expires_at: future, delivered_tokens: [] },
    { id: "o3", user_id: "u-two", trip_id: "t3", kind: "trip_completed", attempts: 1, claim_id: "c3", expires_at: future, delivered_tokens: ["tokA"] },
    { id: "o4", user_id: "u-none", trip_id: "t4", kind: "trip_cancelled", attempts: 1, claim_id: "c4", expires_at: future, delivered_tokens: [] },
    { id: "o5", user_id: "u-bad", trip_id: "t5", kind: "driver_assigned", attempts: 1, claim_id: "c5", expires_at: future, delivered_tokens: [] },
  ];
  const acks = {};
  const sentTo = [];
  const tokenDeletes = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/rest/v1/rpc/claim_push_messages")) return json(claims);
    if (url.endsWith("/rest/v1/rpc/ack_push_message")) { const b = JSON.parse(init.body); acks[b.p_id] = [b.p_outcome, b.p_delivered]; return json(true); }
    if (url.includes("device_push_tokens?select=token,language&user_id=eq.u-ok")) return json([{ token: "tokOK", language: "ru" }]);
    if (url.includes("user_id=eq.u-lookup-fails")) return new Response("{}", { status: 500 });
    if (url.includes("user_id=eq.u-two")) return json([{ token: "tokA", language: "es" }, { token: "tokB", language: "fr" }]);
    if (url.includes("user_id=eq.u-none")) return json([]);
    if (url.includes("user_id=eq.u-bad")) return json([{ token: "tokDead", language: "en" }, { token: "tokBadPayload", language: "en" }]);
    if (url === "https://oauth2.googleapis.com/token") return json({ access_token: "fcm-access" });
    if (url === "https://fcm.googleapis.com/v1/projects/taxiya-proj/messages:send") {
      const message = JSON.parse(init.body).message;
      sentTo.push([message.token, message.notification.title]);
      if (message.token === "tokB") return new Response(JSON.stringify({ error: { status: "UNAVAILABLE" } }), { status: 503 });
      if (message.token === "tokDead") return new Response(JSON.stringify({ error: { status: "NOT_FOUND", details: [{ errorCode: "UNREGISTERED" }] } }), { status: 404 });
      if (message.token === "tokBadPayload") return new Response(JSON.stringify({ error: { status: "INVALID_ARGUMENT" } }), { status: 400 });
      return json({ name: "ok" });
    }
    if (url.includes("device_push_tokens?token=eq.") && init.method === "DELETE") { tokenDeletes.push(decodeURIComponent(url.split("eq.")[1])); return new Response("", { status: 200 }); }
    throw new Error("Unexpected request: " + url);
  };
  const call = (secret) => dispatchPush(new Request("https://taxiya.test/api/push/dispatch", { method: "POST", headers: secret ? { authorization: "Bearer " + secret } : {} }));
  try {
    assert.equal((await call(null)).status, 401);
    assert.equal((await call("wrong")).status, 401);
    const response = await call("cron-secret-test");
    assert.equal(response.status, 200);
    assert.deepEqual(acks.o1, ["sent", ["tokOK"]]);
    assert.ok(sentTo.some(([token, title]) => token === "tokOK" && title === "Новый заказ"), "offer text in the device language");
    assert.equal(acks.o2[0], "retry", "failed token lookup must retry, never skip");
    assert.deepEqual(acks.o3, ["retry", ["tokA"]], "already delivered device is remembered, other device retried");
    assert.equal(sentTo.filter(([token]) => token === "tokA").length, 0, "no second notification to a device that already got it");
    assert.deepEqual(acks.o4, ["skipped", []]);
    assert.deepEqual(tokenDeletes, ["tokDead"], "only UNREGISTERED deletes a token; INVALID_ARGUMENT keeps it");
    assert.equal(acks.o5[0], "skipped");
    assert.equal(classifyFcmError(400, JSON.stringify({ error: { status: "INVALID_ARGUMENT" } })), "rejected");
    assert.equal(classifyFcmError(429, "{}"), "transient");
  } finally {
    restoreEnv();
  }
});

test("Native push lifecycle: A signs in, signs out, B signs in on the same phone", async () => {
  const calls = [];
  const state = emptyPushState();
  let tokenCounter = 0;
  const plugin = {
    checkPermissions: async () => ({ receive: "granted" }),
    requestPermissions: async () => ({ receive: "granted" }),
    getToken: async () => ({ token: "device-token-" + "x".repeat(20) + tokenCounter }),
    deleteToken: async () => { calls.push("deleteToken"); tokenCounter += 1; },
    addListener: async () => ({ remove: async () => undefined }),
  };
  const fetchFn = async (url, init) => { calls.push("register:" + JSON.parse(init.body).action + ":" + init.headers.Authorization); return new Response("{}", { status: 200 }); };
  const A = { access_token: "tokenA", user_id: "A" };
  const B = { access_token: "tokenB", user_id: "B" };
  await syncPushRegistration({ plugin, platform: "android", session: null, language: "es", state, fetchFn });
  assert.deepEqual(calls, [], "nothing happens while signed out");
  await syncPushRegistration({ plugin, platform: "android", session: A, language: "es", state, fetchFn });
  await syncPushRegistration({ plugin, platform: "android", session: A, language: "es", state, fetchFn });
  assert.equal(calls.filter((c) => c.startsWith("register")).length, 1, "same user, token and language registers once");
  await syncPushRegistration({ plugin, platform: "android", session: A, language: "fr", state, fetchFn });
  assert.equal(calls.filter((c) => c.startsWith("register")).length, 2, "language change registers again");
  await unregisterPushOnSignOut(plugin, A.access_token, state, fetchFn);
  assert.ok(calls.includes("register:unregister:Bearer tokenA"));
  assert.equal(calls.at(-1), "deleteToken");
  assert.deepEqual(state, emptyPushState());
  await syncPushRegistration({ plugin, platform: "android", session: B, language: "es", state, fetchFn });
  assert.equal(calls.at(-1), "register:undefined:Bearer tokenB");
  assert.equal(state.userId, "B");
  // session disappears (expired) without a clean sign-out: the token is dropped
  await syncPushRegistration({ plugin, platform: "android", session: null, language: "es", state, fetchFn });
  assert.equal(calls.at(-1), "deleteToken");
  assert.equal(state.userId, null);
  // user switch without sign-out drops the old token before registering the new one
  await syncPushRegistration({ plugin, platform: "android", session: A, language: "es", state, fetchFn });
  const before = calls.length;
  await syncPushRegistration({ plugin, platform: "android", session: B, language: "es", state, fetchFn });
  assert.equal(calls[before], "deleteToken");
  assert.equal(state.userId, "B");
});

test("Driver document status text: reminders, expiry with 7-day period, suspension, 4 languages", async () => {
  const { describeDocumentAlerts, hasActiveDocumentSuspension, SUSPENDED_TEXT } = await import("../lib/document-status.ts");
  const today = "2026-12-18";
  const alerts = [
    { alert_type: "expires_30", expires_on: "2027-01-17", documents: { id: "d1", document_type: "itv" } },
    { alert_type: "expires_1", expires_on: "2026-12-19", documents: { id: "d2", document_type: "insurance" } },
    { alert_type: "expired", expires_on: "2026-12-15", documents: { id: "d3", document_type: "driving_license" } },
    { alert_type: "expired", expires_on: "2026-12-05", documents: { id: "d4", document_type: "dgt_driver_record" } },
    { alert_type: "expired", expires_on: "2026-12-01", documents: { id: "d5", document_type: "unknown_type" } },
  ];
  for (const language of ["es", "en", "ru", "fr"]) {
    const lines = describeDocumentAlerts(alerts, today, language);
    assert.equal(lines.length, 4, "unknown document types are ignored: " + language);
    assert.match(lines[0], /DGT|dgt/i, "expired beyond 7 days is the most urgent");
    assert.ok(lines.every((line) => line.trim().length > 10));
    assert.ok(SUSPENDED_TEXT[language].length > 20);
  }
  const es = describeDocumentAlerts(alerts, today, "es");
  assert.match(es[1], /Te quedan 5 días/, "expired on the 15th, today the 18th: day 3 of 7, 5 days left including today");
  assert.ok(es.some((line) => line.includes("caduca mañana")));
  assert.ok(es.some((line) => line.includes("caduca en 30 días")));
  // Boundaries around the 7-day period (expires_on is the last valid day).
  const boundary = (expiresOn) => describeDocumentAlerts([{ alert_type: expiresOn < today ? "expired" : "expires_1", expires_on: expiresOn, documents: { id: "b", document_type: "itv" } }], today, "es")[0];
  assert.match(boundary("2026-12-18"), /caduca hoy/);
  assert.match(boundary("2026-12-17"), /Te quedan 7 días/, "first day after expiry: 7 days");
  assert.match(boundary("2026-12-11"), /Te quedan 1 día /, "7th day after expiry: last day");
  assert.match(boundary("2026-12-10"), /plazo de 7 días ha terminado/, "8th day after expiry: period over, account paused");
  const now = Date.parse("2026-12-18T12:00:00Z");
  assert.equal(hasActiveDocumentSuspension([{ reason: "expired_documents", lifted_at: null, ends_at: null }], now), true);
  assert.equal(hasActiveDocumentSuspension([{ reason: "expired_documents", lifted_at: "2026-12-17T00:00:00Z", ends_at: null }], now), false);
  assert.equal(hasActiveDocumentSuspension([{ reason: "complaints", lifted_at: null, ends_at: null }], now), false, "other reasons show no document banner");
});

test("Taxi booking falls back to an offline province check when the map service does not answer", async () => {
  configureEnv({ GOOGLE_MAPS_SERVER_API_KEY: "" });
  let tripCreated = false;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
    if (url.includes("/rest/v1/profiles?select=role,stripe_customer_id")) {
      return json([{ role: "passenger", stripe_customer_id: null, stripe_default_payment_method_id: null }]);
    }
    if (url.includes("/rest/v1/rpc/has_unrated_trip")) return json(false);
    if (url.startsWith("https://nominatim.openstreetmap.org/reverse")) return new Response("busy", { status: 429 });
    if (url.includes("/rest/v1/trips") && init.method === "POST") { tripCreated = true; return json([{ id: tripId }], 201); }
    throw new Error("unexpected fetch " + url);
  };
  try {
    const ok = await createTrip(request("https://taxiya.test/api/trips/book", {
      action: "taxi_create", request_id: tripId, service_type: "taxi", payment_method: "in_car_cash",
      pickup_address: "Plaza Triangular, Benidorm", destination_address: "Altea",
      pickup_province: "Alicante", pickup_latitude: 38.5385, pickup_longitude: -0.131,
    }, { authorization: "Bearer passenger-token" }));
    assert.equal(ok.status, 200, await ok.clone().text());
    assert.equal(tripCreated, true);
    tripCreated = false;
    const wrong = await createTrip(request("https://taxiya.test/api/trips/book", {
      action: "taxi_create", request_id: tripId, service_type: "taxi", payment_method: "in_car_cash",
      pickup_address: "Plaza Triangular, Benidorm", destination_address: "Altea",
      pickup_province: "Madrid", pickup_latitude: 38.5385, pickup_longitude: -0.131,
    }, { authorization: "Bearer passenger-token" }));
    assert.equal(wrong.status, 422);
    assert.equal(tripCreated, false);
  } finally {
    restoreEnv();
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { POST as createTrip } from "../app/api/trips/book/route.ts";
import { POST as cancelTrip } from "../app/api/trips/cancel/route.ts";
import { resetRateLimitsForTests } from "../lib/rate-limit.ts";

const passengerId = "11111111-1111-4111-8111-111111111111";
const tripId = "33333333-3333-4333-8333-333333333333";
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
const post = (url, body) => new Request(url, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer passenger-token" }, body: JSON.stringify(body) });
const booking = {
  action: "taxi_create", request_id: tripId, service_type: "taxi",
  pickup_address: "Puerta del Sol, Madrid", destination_address: "Atocha, Madrid", pickup_province: "Madrid",
  pickup_latitude: 40.4169, pickup_longitude: -3.7035,
};

async function withEnv(env, fetchImpl, run) {
  const saved = { ...process.env };
  const prior = globalThis.fetch;
  resetRateLimitsForTests();
  Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service", GOOGLE_MAPS_SERVER_API_KEY: "maps", ...env });
  for (const key of ["STRIPE_SECRET_KEY", "TAXIYA_PAYMENTS_DISABLED_FOR_TEST", "TAXIYA_CANCELLATION_FEE_APPROVED", "TAXIYA_PAYMENT_MODE"]) if (!(key in env)) delete process.env[key];
  globalThis.fetch = fetchImpl;
  try { await run(); } finally { globalThis.fetch = prior; process.env = saved; }
}

function bookingFetch(state) {
  return async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
    if (url.includes("/rest/v1/profiles?select=role,stripe_customer_id")) return json([{ role: "passenger", stripe_customer_id: null, stripe_default_payment_method_id: null }]);
    if (url.includes("maps.googleapis.com/maps/api/geocode/json")) return json({ status: "OK", results: [{ address_components: [{ long_name: "Madrid", short_name: "M", types: ["administrative_area_level_2"] }, { long_name: "España", short_name: "ES", types: ["country"] }] }] });
    if (url.includes("/rest/v1/rpc/has_unrated_trip")) return json(false);
    if (url.includes("/rest/v1/trips?on_conflict=id") && init.method === "POST") { state.inserted = true; state.row = JSON.parse(init.body); return json([{ id: tripId }], 201); }
    throw new Error("Unexpected request: " + url);
  };
}

test("in-car payments (default): booking needs no saved card and stores the payment method", async () => {
  const state = {};
  await withEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://xwfqabjpwmlrxomspvdx.supabase.co" }, bookingFetch(state), async () => {
    const response = await createTrip(post("https://taxiya.test/api/trips/book", { ...booking, payment_method: "in_car_cash" }));
    assert.equal(response.status, 200);
    assert.equal(state.inserted, true);
    assert.equal(state.row.payment_method, "in_car_cash");
    const bad = await createTrip(post("https://taxiya.test/api/trips/book", { ...booking, payment_method: "bitcoin" }));
    assert.equal(bad.status, 400);
  });
});

test("stripe mode: booking without a saved card is refused", async () => {
  const state = {};
  await withEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://kqhkeoqcbkgbucegmbta.supabase.co", TAXIYA_PAYMENT_MODE: "stripe" }, bookingFetch(state), async () => {
    const response = await createTrip(post("https://taxiya.test/api/trips/book", booking));
    assert.equal(response.status, 402);
    assert.equal(state.inserted, undefined);
  });
});

test("test flag allows booking without a card on the test database only", async () => {
  const state = {};
  await withEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://kqhkeoqcbkgbucegmbta.supabase.co", TAXIYA_PAYMENTS_DISABLED_FOR_TEST: "1", TAXIYA_PAYMENT_MODE: "stripe" }, bookingFetch(state), async () => {
    const response = await createTrip(post("https://taxiya.test/api/trips/book", booking));
    assert.notEqual(response.status, 402);
    assert.equal(state.inserted, true);
  });
  const prod = {};
  await withEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://xwfqabjpwmlrxomspvdx.supabase.co", TAXIYA_PAYMENTS_DISABLED_FOR_TEST: "1", TAXIYA_PAYMENT_MODE: "stripe" }, bookingFetch(prod), async () => {
    const response = await createTrip(post("https://taxiya.test/api/trips/book", booking));
    assert.equal(response.status, 402);
    assert.equal(prod.inserted, undefined);
  });
});

test("a free cancellation works without any Stripe key", async () => {
  await withEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://xwfqabjpwmlrxomspvdx.supabase.co" }, async (input) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
    if (url.includes("/rest/v1/rpc/cancel_my_trip_request")) return json({ cancelled: true, fee_required: false });
    if (url.includes("api.stripe.com")) throw new Error("Stripe must not be called");
    throw new Error("Unexpected request: " + url);
  }, async () => {
    const response = await cancelTrip(post("https://taxiya.test/api/trips/cancel", { trip_id: tripId }));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { cancelled: true, fee_charged: false, fee_cents: 0 });
  });
});

test("a fee that cannot be charged without Stripe is recorded as failed, never charged", async () => {
  let patched = null;
  await withEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://xwfqabjpwmlrxomspvdx.supabase.co", TAXIYA_CANCELLATION_FEE_APPROVED: "true" }, async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return json({ id: passengerId });
    if (url.includes("/rest/v1/rpc/cancel_my_trip_request")) return json({ cancelled: true, fee_required: true, fee_status: "pending" });
    if (url.includes("/rest/v1/trips?id=eq.") && init.method === "PATCH") { patched = JSON.parse(init.body); return json([], 200); }
    if (url.includes("api.stripe.com")) throw new Error("Stripe must not be called");
    throw new Error("Unexpected request: " + url);
  }, async () => {
    const response = await cancelTrip(post("https://taxiya.test/api/trips/cancel", { trip_id: tripId, confirm_fee: true }));
    assert.equal(response.status, 402);
    assert.deepEqual(patched, { cancellation_fee_status: "failed" });
  });
});

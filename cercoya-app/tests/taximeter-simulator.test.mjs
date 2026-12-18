import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { GET, POST } from "../app/api/admin/taximeter-simulator/route.ts";

const when = "2026-12-18T10:00:00Z";
const secret = "s".repeat(48);
const deviceRow = "11111111-1111-4111-8111-111111111111";
const trip = "22222222-2222-4222-8222-222222222222";
const req = (method, body) => new Request("https://test.taxiya.test/api/admin/taximeter-simulator", {
  method, headers: { authorization: "Bearer admin", "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined,
});

test("taximeter simulator is off unless enabled, and never runs against production", async () => {
  const env = { ...process.env };
  const prior = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new Error("no network expected"); };
    Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: "https://kqhkeoqcbkgbucegmbta.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "a", SUPABASE_SERVICE_ROLE_KEY: "s", TAXIYA_ADMIN_EMAILS: "admin@taxiya.test" });
    delete process.env.TAXIYA_TAXIMETER_SIMULATOR;
    assert.equal((await GET(req("GET"))).status, 404);
    process.env.TAXIYA_TAXIMETER_SIMULATOR = "1";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://xwfqabjpwmlrxomspvdx.supabase.co";
    assert.equal((await GET(req("GET"))).status, 404);
    assert.equal((await POST(req("POST", { device_id: deviceRow, fare_cents: 1250 }))).status, 404);
  } finally { globalThis.fetch = prior; process.env = env; }
});

test("taximeter simulator signs a stopped event for the bound trip through the real webhook", async () => {
  const env = { ...process.env };
  const prior = globalThis.fetch;
  let sent = null;
  try {
    Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: "https://kqhkeoqcbkgbucegmbta.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "a", SUPABASE_SERVICE_ROLE_KEY: "s", TAXIYA_ADMIN_EMAILS: "admin@taxiya.test", TAXIYA_TAXIMETER_SIMULATOR: "1" });
    globalThis.fetch = async (input, init = {}) => {
      const url = String(input);
      if (url.endsWith("/auth/v1/user")) return Response.json({ id: "u", email: "admin@taxiya.test", email_confirmed_at: when });
      if (url.includes("/rest/v1/taximeter_devices")) {
        assert.ok(url.includes("provider=eq.other"));
        return Response.json([{ id: deviceRow, device_id: "SIM-1", provider: "other", webhook_secret: secret, active_trip_id: trip, is_active: true }]);
      }
      if (url === "https://test.taxiya.test/api/taximeter/webhook") { sent = init; return Response.json({ accepted: true, result: "recorded" }); }
      throw new Error("Unexpected request " + url);
    };
    assert.equal((await POST(req("POST", { device_id: deviceRow, fare_cents: 0 }))).status, 400);
    const ok = await POST(req("POST", { device_id: deviceRow, fare_cents: 1250, distance_meters: 5000 }));
    assert.equal(ok.status, 200);
    const event = JSON.parse(sent.body);
    assert.equal(event.trip_id, trip);
    assert.equal(event.fare_cents, 1250);
    assert.equal(event.provider, "other");
    assert.equal(event.state, "stopped");
    const expected = createHmac("sha256", secret).update(sent.headers["X-TAXIYA-Timestamp"] + "." + sent.body).digest("hex");
    assert.equal(sent.headers["X-TAXIYA-Signature"], expected);
    assert.equal(sent.headers["X-TAXIYA-Device-Id"], "SIM-1");
  } finally { globalThis.fetch = prior; process.env = env; }
});

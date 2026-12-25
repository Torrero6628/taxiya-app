import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { GET as people } from "../app/api/trips/people/route.ts";
import { POST as driverCancel } from "../app/api/trips/driver-cancel/route.ts";
import { etaMinutes } from "../lib/leaflet-loader.ts";
import { resetRateLimitsForTests } from "../lib/rate-limit.ts";

const P = "11111111-1111-4111-8111-111111111111", D = "22222222-2222-4222-8222-222222222222", X = "33333333-3333-4333-8333-333333333333", T = "44444444-4444-4444-8444-444444444444";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://db.test"; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon"; process.env.SUPABASE_SERVICE_ROLE_KEY = "service";

function world(user, status) {
  resetRateLimitsForTests();
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url); calls.push([init.method || "GET", u, init.body]);
    const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
    if (u.includes("/auth/v1/user")) return user ? j({ id: user }) : j({}, 401);
    if (u.includes("/rpc/cancel_my_trip_request")) return j({ cancelled: true });
    if (u.includes("/trips?")) return j(u.includes("assigned_driver_id=eq.") && !u.includes("eq." + D) ? [] : [{ passenger_id: P, assigned_driver_id: D, assigned_vehicle_id: "v", status }]);
    if (u.includes("/profiles?")) return j([{ full_name: u.includes(D) ? "Noemi García López" : "Ana Pérez" }]);
    if (u.includes("/vehicles?")) return j([{ make: "Toyota", model: "Corolla", plate_number: "1234ABC", permit_reference: "77" }]);
    return j([]);
  };
  return calls;
}
const get = () => people(new Request("https://x/api/trips/people?trip_id=" + T, { headers: { authorization: "Bearer t" } }));
const cancel = () => driverCancel(new Request("https://x/api/trips/driver-cancel", { method: "POST", headers: { authorization: "Bearer t" }, body: JSON.stringify({ trip_id: T }) }));

test("the passenger sees the taxi, the driver sees a first name, nobody else sees anything", async () => {
  world(P, "accepted");
  assert.deepEqual(await (await get()).json(), { driver: { name: "Noemi" }, vehicle: { make: "Toyota", model: "Corolla", plate: "1234ABC", licence: "77" } });
  world(D, "in_progress");
  assert.deepEqual(await (await get()).json(), { passenger: { name: "Ana" } });
  world(X, "accepted"); assert.equal((await get()).status, 404);
  world(P, "completed"); assert.equal((await get()).status, 409);
  world(null, "accepted"); assert.equal((await get()).status, 401);
});

test("the driver can let an accepted ride go, free of charge, but not a started one or someone else's", async () => {
  const calls = world(D, "accepted");
  assert.equal((await cancel()).status, 200);
  assert.deepEqual(JSON.parse(calls.find((c) => c[1].includes("cancel_my_trip_request"))[2]), { p_trip_id: T, p_passenger_id: P, p_apply_cancellation_fee: false });
  for (const [user, status, code] of [[D, "in_progress", 409], [X, "accepted", 404]]) {
    const c = world(user, status); assert.equal((await cancel()).status, code); assert.ok(!c.some((x) => x[1].includes("cancel_my_trip_request")));
  }
});

test("alerts never break the page and the driver is never left waiting for GPS", () => {
  const driver = readFileSync(new URL("../app/driver/page.tsx", import.meta.url), "utf8");
  const sw = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
  assert.ok(!driver.includes("new Notification("), "Android throws on new Notification()");
  assert.match(sw, /notificationclick/);
  assert.match(driver, /resolve\(latestFix\.current\)/);
  assert.match(driver, /STALE_REQUEST_MS/);
});

test("the time estimate is realistic for town and motorway", () => {
  assert.ok(etaMinutes(2) >= 4 && etaMinutes(2) <= 8);
  assert.ok(etaMinutes(46) >= 40 && etaMinutes(46) <= 60);
});

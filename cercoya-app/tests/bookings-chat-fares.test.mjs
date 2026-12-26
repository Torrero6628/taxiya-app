import assert from "node:assert/strict";
import test from "node:test";
import { GET as readChat, POST as writeChat } from "../app/api/chat/route.ts";
import { GET as listBookings, POST as changeBooking } from "../app/api/reservations/route.ts";
import { POST as noteFare } from "../app/api/trips/fare-check/route.ts";
import { resetRateLimitsForTests } from "../lib/rate-limit.ts";
import { QUICK_CODES } from "../lib/ride-requests.ts";
import { QUICK_TEXT } from "../lib/ride-text.ts";

const P = "11111111-1111-4111-8111-111111111111", T = "44444444-4444-4444-8444-444444444444", R = "55555555-5555-4555-8555-555555555555";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://db.test"; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon"; process.env.SUPABASE_SERVICE_ROLE_KEY = "service";

function world({ room = [], rpc = null, status = "completed", role = "driver" } = {}) {
  resetRateLimitsForTests();
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url); calls.push([init.method || "GET", u, init.body]);
    const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
    if (u.includes("/auth/v1/user")) return j({ id: P });
    if (u.includes("/rpc/ride_chat_access")) return j(room);
    if (u.includes("/rpc/")) return rpc ? j({ message: rpc }, 400) : j(null);
    if (u.includes("/ride_messages")) return init.method === "POST" ? new Response(null, { status: 201 }) : j([{ id: 2, sender_id: P, kind: "quick", body: "ok" }, { id: 1, sender_id: "other", kind: "text", body: "hola" }]);
    if (u.includes("/profiles?")) return j([{ role }]);
    if (u.includes("/vehicles?")) return j([]);
    if (u.includes("/trips?")) return j(status ? [{ status }] : []);
    if (u.includes("/trip_fare_checks")) return j([{ trip_id: T }], 201);
    return j({});
  };
  return calls;
}
const post = (route, body) => route(new Request("https://x/", { method: "POST", headers: { authorization: "Bearer t" }, body: JSON.stringify(body) }));
const open = [{ trip_id: T, reservation_id: R, is_open: true }];

test("chat: only the two people of the ride, no sender ids, own messages marked", async () => {
  world(); assert.equal((await readChat(new Request("https://x/?trip_id=" + T, { headers: { authorization: "Bearer t" } }))).status, 404);
  world({ room: open });
  const body = await (await readChat(new Request("https://x/?trip_id=" + T, { headers: { authorization: "Bearer t" } }))).json();
  assert.deepEqual(body.messages.map((m) => [m.id, m.mine]), [[1, false], [2, true]]);
  assert.ok(!JSON.stringify(body).includes("sender_id"));
});

test("chat: bad messages and closed chats are refused before anything is written", async () => {
  for (const bad of [{ kind: "text", body: " " }, { kind: "text", body: "x".repeat(501) }, { kind: "quick", body: "nope" }, { kind: "place", latitude: 10, longitude: 10 }, { kind: "x" }]) {
    const calls = world({ room: open }); assert.equal((await post(writeChat, { trip_id: T, ...bad })).status, 400); assert.ok(!calls.some((c) => c[1].includes("ride_messages")));
  }
  world({ room: [{ ...open[0], is_open: false }] }); assert.equal((await post(writeChat, { trip_id: T, kind: "text", body: "hola" })).status, 409);
  const calls = world({ room: open }); assert.equal((await post(writeChat, { trip_id: T, kind: "text", body: " hola " })).status, 200);
  const saved = JSON.parse(calls.at(-1)[2]); assert.equal(saved.body, "hola"); assert.equal(saved.sender_id, P); assert.equal(saved.reservation_id, null);
});

test("ready phrases exist in all 9 languages", () => {
  for (const code of QUICK_CODES) assert.equal(QUICK_TEXT[code].filter(Boolean).length, 9);
});

test("bookings: the signed-in person is always the one acting, and errors come back as codes", async () => {
  const good = { action: "create", id: R, local_time: "2027-01-02T10:30", pickup_address: "Hotel Bali", destination_address: "Aeropuerto", pickup_province: "Alicante", pickup_latitude: 38.54, pickup_longitude: -0.14, payment_method: "in_car_cash" };
  let calls = world(); assert.equal((await post(changeBooking, { ...good, passenger_id: "someone" })).status, 200);
  assert.equal(JSON.parse(calls.at(-1)[2]).p_passenger_id, P);
  for (const bad of [{ local_time: "mañana" }, { pickup_latitude: 43.4 }, { pickup_province: "Paris" }, { payment_method: "free" }, { action: "drop" }, { id: "1" }]) { world(); assert.equal((await post(changeBooking, { ...good, ...bad })).status, 400); }
  world({ rpc: "ALREADY_TAKEN" }); const taken = await post(changeBooking, { action: "take", id: R }); assert.equal(taken.status, 409); assert.equal((await taken.json()).code, "ALREADY_TAKEN");
  world({ rpc: "secret internals" }); assert.ok(!(await (await post(changeBooking, { action: "take", id: R })).text()).includes("secret"));
  calls = world(); assert.deepEqual(await (await listBookings(new Request("https://x/", { headers: { authorization: "Bearer t" } }))).json(), { role: "driver", open: [], mine: [] }, "a driver without an approved taxi sees no bookings");
});

test("fare note: own started ride only, a real photo, a sensible amount", async () => {
  const send = (amount, file, status) => { const calls = world({ status }); const form = new FormData(); form.set("trip_id", T); form.set("amount_cents", amount); if (file) form.set("photo", file); return noteFare(new Request("https://x/", { method: "POST", headers: { authorization: "Bearer t" }, body: form })).then((r) => [r.status, calls]); };
  const jpg = new File([new Uint8Array([0xff, 0xd8, 1])], "a.jpg", { type: "image/jpeg" });
  assert.equal((await send("50", jpg))[0], 400);
  assert.equal((await send("1250", new File(["<html>"], "a.jpg", { type: "image/jpeg" })))[0], 400);
  assert.equal((await send("1250", jpg, null))[0], 404);
  assert.equal((await send("1250", jpg, "requested"))[0], 409);
  const [status, calls] = await send("1250", jpg);
  assert.equal(status, 200); assert.ok(calls.some((c) => c[1].includes("/storage/v1/object/fare-photos/" + T)));
});

import test from "node:test";
import assert from "node:assert/strict";
import { GET, POST } from "../app/api/admin/balance-topups/route.ts";

const when = "2026-12-18T10:00:00Z";
const req = (method, body, token = "admin") => new Request("https://taxiya.test/api/admin/balance-topups", {
  method, headers: { authorization: "Bearer " + token, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined,
});

async function withEnv(fetchImpl, run) {
  const saved = { ...process.env };
  const prior = globalThis.fetch;
  Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: "https://supabase.test", NEXT_PUBLIC_SUPABASE_ANON_KEY: "a", SUPABASE_SERVICE_ROLE_KEY: "s", TAXIYA_ADMIN_EMAILS: "owner@taxiya.test" });
  globalThis.fetch = fetchImpl;
  try { await run(); } finally { globalThis.fetch = prior; process.env = saved; }
}

test("only a configured, confirmed admin can see or process top-ups", async () => {
  await withEnv(async (input) => {
    if (String(input).endsWith("/auth/v1/user")) return Response.json({ id: "d", email: "driver@taxiya.test", email_confirmed_at: when });
    throw new Error("no data access expected");
  }, async () => {
    assert.equal((await GET(req("GET"))).status, 403);
    assert.equal((await POST(req("POST", { request_id: "11111111-1111-4111-8111-111111111111", approve: true }))).status, 403);
  });
});

test("an admin confirmation calls process_balance_topup with the admin's id", async () => {
  let rpc = null;
  await withEnv(async (input, init = {}) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return Response.json({ id: "admin-1", email: "owner@taxiya.test", email_confirmed_at: when });
    if (url.endsWith("/rest/v1/rpc/process_balance_topup")) { rpc = JSON.parse(init.body); return Response.json("confirmed"); }
    throw new Error("Unexpected " + url);
  }, async () => {
    assert.equal((await POST(req("POST", { request_id: "bad", approve: true }))).status, 400);
    const ok = await POST(req("POST", { request_id: "11111111-1111-4111-8111-111111111111", approve: true, note: "ok" }));
    assert.equal(ok.status, 200);
    assert.deepEqual(await ok.json(), { status: "confirmed" });
    assert.deepEqual(rpc, { p_request_id: "11111111-1111-4111-8111-111111111111", p_admin_id: "admin-1", p_approve: true, p_note: "ok" });
  });
});

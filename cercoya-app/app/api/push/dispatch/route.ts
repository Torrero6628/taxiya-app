import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { getFcmAccessToken, readServiceAccount, sendFcm } from "@/lib/push";

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function secretMatches(provided: string, expected: string) {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Called every minute by a scheduler (Vercel Cron sends "Authorization: Bearer $CRON_SECRET").
// Sends queued push messages. Safe to call repeatedly: each message is sent once.
export async function GET(request: Request) { return dispatch(request); }
export async function POST(request: Request) { return dispatch(request); }

async function dispatch(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const cronSecret = process.env.CRON_SECRET;
  if (!supabaseUrl || !serviceKey || !cronSecret) return fail("Dispatcher is not configured.", 503);
  const authorization = request.headers.get("authorization") || "";
  if (!authorization.startsWith("Bearer ") || !secretMatches(authorization.slice(7), cronSecret)) return fail("Not allowed.", 401);

  const account = readServiceAccount();
  if (!account) return NextResponse.json({ ok: true, sent: 0, note: "FCM_SERVICE_ACCOUNT_JSON is not set; messages stay queued." });

  const headers = { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" };
  const pending = await fetch(supabaseUrl + "/rest/v1/push_outbox?select=id,user_id,trip_id,kind,attempts&status=eq.pending&order=created_at.asc&limit=50", { headers, cache: "no-store" });
  if (!pending.ok) return fail("Could not read the queue.", 502);
  const items = await pending.json() as Array<{ id: string; user_id: string; trip_id: string | null; kind: string; attempts: number }>;
  if (items.length === 0) return NextResponse.json({ ok: true, sent: 0 });

  const accessToken = await getFcmAccessToken(account);
  if (!accessToken) return fail("Could not authenticate with Firebase.", 502);

  let sent = 0;
  for (const item of items) {
    const tokensResponse = await fetch(supabaseUrl + "/rest/v1/device_push_tokens?select=token&user_id=eq." + item.user_id, { headers, cache: "no-store" });
    const tokens = tokensResponse.ok ? await tokensResponse.json() as Array<{ token: string }> : [];
    let delivered = false;
    for (const { token } of tokens) {
      const result = await sendFcm(account.project_id, accessToken, token, item.kind, item.trip_id);
      if (result === "sent") delivered = true;
      if (result === "invalid_token") {
        await fetch(supabaseUrl + "/rest/v1/device_push_tokens?token=eq." + encodeURIComponent(token), { method: "DELETE", headers, cache: "no-store" });
      }
    }
    const attempts = item.attempts + 1;
    const status = delivered ? "sent" : tokens.length === 0 ? "skipped" : attempts >= 3 ? "failed" : "pending";
    await fetch(supabaseUrl + "/rest/v1/push_outbox?id=eq." + item.id, {
      method: "PATCH", headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify({ status, attempts, ...(delivered ? { sent_at: new Date().toISOString() } : {}) }), cache: "no-store",
    });
    if (delivered) sent += 1;
  }
  return NextResponse.json({ ok: true, sent, processed: items.length }, { headers: { "Cache-Control": "no-store" } });
}

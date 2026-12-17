import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { getFcmAccessToken, pushLanguage, readServiceAccount, sendFcm, type PushKind } from "@/lib/push";

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function secretMatches(provided: string, expected: string) {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

type Claimed = { id: string; user_id: string; trip_id: string | null; kind: PushKind; attempts: number; claim_id: string; expires_at: string | null; delivered_tokens: string[] };

// Scheduler entry point (Vercel Cron sends "Authorization: Bearer $CRON_SECRET").
// Messages are claimed in the database (FOR UPDATE SKIP LOCKED with a lease), so two overlapping runs never
// take the same message. Delivery is at-least-once: a crash between sending and confirming can resend after the lease.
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
  const claimResponse = await fetch(supabaseUrl + "/rest/v1/rpc/claim_push_messages", {
    method: "POST", headers, body: JSON.stringify({ p_limit: 25, p_lease_seconds: 60 }), cache: "no-store",
  });
  if (!claimResponse.ok) return fail("Could not claim messages.", 502);
  const items = await claimResponse.json() as Claimed[];
  if (items.length === 0) return NextResponse.json({ ok: true, sent: 0, processed: 0 }, { headers: { "Cache-Control": "no-store" } });

  const ack = (item: Claimed, outcome: "sent" | "retry" | "skipped" | "failed", delivered: string[]) => fetch(supabaseUrl + "/rest/v1/rpc/ack_push_message", {
    method: "POST", headers, body: JSON.stringify({ p_id: item.id, p_claim_id: item.claim_id, p_outcome: outcome, p_delivered: delivered }), cache: "no-store",
  }).catch(() => null);

  const accessToken = await getFcmAccessToken(account);
  if (!accessToken) {
    // Our own configuration problem: give the messages back for a later retry.
    for (const item of items) await ack(item, "retry", item.delivered_tokens || []);
    return fail("Could not authenticate with Firebase.", 502);
  }

  let sent = 0;
  let retried = 0;
  for (const item of items) {
    const tokensResponse = await fetch(supabaseUrl + "/rest/v1/device_push_tokens?select=token,language&user_id=eq." + item.user_id, { headers, cache: "no-store" }).catch(() => null);
    if (!tokensResponse || !tokensResponse.ok) {
      // A failed lookup is not "no devices": retry, never skip.
      await ack(item, "retry", item.delivered_tokens || []);
      retried += 1;
      continue;
    }
    const tokens = await tokensResponse.json() as Array<{ token: string; language: string }>;
    if (tokens.length === 0) { await ack(item, "skipped", []); continue; }

    const delivered = new Set(item.delivered_tokens || []);
    let transient = false;
    for (const device of tokens) {
      if (delivered.has(device.token)) continue;
      const result = await sendFcm(account.project_id, accessToken, device.token, item.kind, pushLanguage(device.language), { tripId: item.trip_id, expiresAt: item.expires_at });
      if (result === "sent") delivered.add(device.token);
      else if (result === "invalid_token") {
        await fetch(supabaseUrl + "/rest/v1/device_push_tokens?token=eq." + encodeURIComponent(device.token), { method: "DELETE", headers, cache: "no-store" }).catch(() => null);
      } else if (result === "transient") transient = true;
    }
    if (transient) {
      // Remember who already got it so the retry does not notify them twice.
      await ack(item, item.attempts >= 5 ? "failed" : "retry", [...delivered]);
      retried += 1;
    } else if (delivered.size > 0) {
      await ack(item, "sent", [...delivered]);
      sent += 1;
    } else {
      await ack(item, "skipped", []);
    }
  }
  return NextResponse.json({ ok: true, sent, retried, processed: items.length }, { headers: { "Cache-Control": "no-store" } });
}

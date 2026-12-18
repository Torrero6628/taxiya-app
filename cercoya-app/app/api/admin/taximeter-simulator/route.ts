import { createHmac, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

// TEST ONLY. Sends a signed "meter stopped" event for a simulator taximeter (provider "other")
// through the normal /api/taximeter/webhook path, so the trip is settled exactly as with a real device.
// Disabled unless TAXIYA_TAXIMETER_SIMULATOR=1, and always disabled against the production database.
const PRODUCTION_PROJECT_REF = "xwfqabjpwmlrxomspvdx";

type User = { id: string; email?: string; email_confirmed_at?: string | null; confirmed_at?: string | null };
type Device = { id: string; device_id: string; provider: string; webhook_secret: string; active_trip_id: string | null; is_active: boolean };

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function simulatorEnabled(supabaseUrl: string | undefined) {
  return process.env.TAXIYA_TAXIMETER_SIMULATOR === "1" && !!supabaseUrl && !supabaseUrl.includes(PRODUCTION_PROJECT_REF);
}

async function adminConfig(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const admins = (process.env.TAXIYA_ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  if (!simulatorEnabled(supabaseUrl)) return { error: "Not found.", status: 404 as const };
  if (!supabaseUrl || !anonKey || !serviceKey) return { error: "Admin service is not configured.", status: 503 as const };
  if (admins.length === 0) return { error: "Set TAXIYA_ADMIN_EMAILS in the server environment.", status: 503 as const };
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return { error: "Authentication required.", status: 401 as const };
  const response = await fetch(supabaseUrl + "/auth/v1/user", { headers: { apikey: anonKey, Authorization: "Bearer " + token }, cache: "no-store" });
  if (!response.ok) return { error: "Invalid session.", status: 401 as const };
  const user = await response.json() as User;
  const email = user.email?.trim().toLowerCase();
  if (!user.id || !email || !(user.email_confirmed_at || user.confirmed_at) || !admins.includes(email)) {
    return { error: "Administrator access required.", status: 403 as const };
  }
  return { supabaseUrl, serviceKey };
}

async function loadDevices(supabaseUrl: string, serviceKey: string, filter = "") {
  const response = await fetch(
    supabaseUrl + "/rest/v1/taximeter_devices?select=id,device_id,provider,webhook_secret,active_trip_id,is_active&provider=eq.other&is_active=eq.true" + filter,
    { headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }, cache: "no-store" },
  );
  if (!response.ok) return null;
  return await response.json() as Device[];
}

export async function GET(request: Request) {
  const cfg = await adminConfig(request);
  if ("error" in cfg && typeof cfg.error === "string") return fail(cfg.error, cfg.status ?? 500);
  const devices = await loadDevices(cfg.supabaseUrl, cfg.serviceKey);
  if (!devices) return fail("Could not load simulator taximeters.", 502);
  return NextResponse.json(
    { enabled: true, devices: devices.map((d) => ({ id: d.id, device_id: d.device_id, active_trip_id: d.active_trip_id })) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const cfg = await adminConfig(request);
  if ("error" in cfg && typeof cfg.error === "string") return fail(cfg.error, cfg.status ?? 500);
  let body: { device_id?: unknown; fare_cents?: unknown; distance_meters?: unknown };
  try { body = await request.json(); } catch { return fail("Invalid request.", 400); }
  if (typeof body.device_id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.device_id)) return fail("Invalid simulator taximeter.", 400);
  if (!Number.isSafeInteger(body.fare_cents) || (body.fare_cents as number) < 1 || (body.fare_cents as number) > 100000) return fail("Fare must be between 0.01 and 1000 EUR.", 400);
  if (body.distance_meters !== undefined && (!Number.isSafeInteger(body.distance_meters) || (body.distance_meters as number) < 0 || (body.distance_meters as number) > 500000)) return fail("Invalid distance.", 400);
  const devices = await loadDevices(cfg.supabaseUrl, cfg.serviceKey, "&id=eq." + encodeURIComponent(body.device_id));
  const device = devices?.[0];
  if (!device) return fail("Simulator taximeter not found. Register one with provider \"other\".", 404);
  if (!device.active_trip_id) return fail("No trip is running on this taximeter. Start the trip first.", 409);
  const endedAt = new Date();
  const event = {
    provider: "other", event_id: "sim-" + randomUUID(), trip_id: device.active_trip_id, state: "stopped",
    fare_cents: body.fare_cents, currency: "EUR", distance_meters: body.distance_meters,
    ended_at: endedAt.toISOString(),
  };
  const raw = JSON.stringify(event);
  const timestamp = String(Math.floor(endedAt.getTime() / 1000));
  const signature = createHmac("sha256", device.webhook_secret).update(timestamp + "." + raw).digest("hex");
  const webhook = new URL("/api/taximeter/webhook", request.url);
  const response = await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-TAXIYA-Device-Id": device.device_id, "X-TAXIYA-Timestamp": timestamp, "X-TAXIYA-Signature": signature },
    body: raw, cache: "no-store",
  });
  const result = await response.json().catch(() => ({}));
  return NextResponse.json({ simulated: true, status: response.status, result }, { status: response.ok ? 200 : response.status, headers: { "Cache-Control": "no-store" } });
}

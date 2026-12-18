import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

const REASONS = ["expired_documents", "complaints", "fraud_suspicion", "admin_decision", "other"] as const;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function config() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const admins = (process.env.TAXIYA_ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  if (!supabaseUrl || !anonKey || !serviceKey) return null;
  return { supabaseUrl, anonKey, serviceKey, admins };
}

async function authorize(request: Request) {
  const cfg = config();
  if (!cfg) return { ok: false as const, error: "Suspensions are not configured.", status: 503 as const };
  if (cfg.admins.length === 0) return { ok: false as const, error: "Set TAXIYA_ADMIN_EMAILS in the server environment.", status: 503 as const };
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return { ok: false as const, error: "Authentication required.", status: 401 as const };
  const response = await fetch(cfg.supabaseUrl + "/auth/v1/user", { headers: { apikey: cfg.anonKey, Authorization: "Bearer " + token }, cache: "no-store" });
  if (!response.ok) return { ok: false as const, error: "Invalid session.", status: 401 as const };
  const user = await response.json() as { id?: string; email?: string; email_confirmed_at?: string | null; confirmed_at?: string | null };
  const email = user.email?.trim().toLowerCase();
  if (!user.id || !email || !(user.email_confirmed_at || user.confirmed_at) || !cfg.admins.includes(email)) {
    return { ok: false as const, error: "Administrator access required.", status: 403 as const };
  }
  return { ok: true as const, cfg, user: { id: user.id, email } };
}

function serviceHeaders(cfg: NonNullable<ReturnType<typeof config>>, extra: Record<string, string> = {}) {
  return { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey, "Content-Type": "application/json", ...extra };
}

export async function GET(request: Request) {
  const access = await authorize(request);
  if (!access.ok) return fail(access.error, access.status);
  const { cfg } = access;
  const response = await fetch(
    cfg.supabaseUrl + "/rest/v1/driver_suspensions?select=id,driver_id,reason,note,starts_at,ends_at,lifted_at,lift_note,created_by,created_at&order=created_at.desc&limit=100",
    { headers: serviceHeaders(cfg), cache: "no-store" },
  );
  if (!response.ok) return fail("Could not load suspensions.", 502);
  const rows = await response.json() as Array<{ driver_id: string }>;
  const ids = [...new Set(rows.map((row) => row.driver_id))];
  let names: Record<string, string> = {};
  if (ids.length > 0) {
    const profiles = await fetch(cfg.supabaseUrl + "/rest/v1/profiles?select=id,full_name&id=in.(" + ids.join(",") + ")", { headers: serviceHeaders(cfg), cache: "no-store" });
    if (profiles.ok) names = Object.fromEntries((await profiles.json() as Array<{ id: string; full_name: string | null }>).map((p) => [p.id, p.full_name || ""]));
  }
  return NextResponse.json({ suspensions: rows.map((row) => ({ ...row, driver_name: names[row.driver_id] || "" })) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const limited = rateLimit(request, "admin-suspensions", 30, 60_000);
  if (limited) return limited;
  const access = await authorize(request);
  if (!access.ok) return fail(access.error, access.status);
  const { cfg, user } = access;

  let body: { action?: string; driver_id?: string; reason?: string; note?: string; ends_at?: string | null; suspension_id?: string; lift_note?: string };
  try { body = await request.json(); } catch { return fail("Invalid request.", 400); }

  if (body.action === "suspend") {
    if (typeof body.driver_id !== "string" || !uuid.test(body.driver_id)) return fail("Select a driver.", 400);
    if (!REASONS.includes(body.reason as typeof REASONS[number])) return fail("Choose a reason.", 400);
    const note = typeof body.note === "string" ? body.note.trim() : "";
    if (note.length > 1000) return fail("The note is too long.", 400);
    let endsAt: string | null = null;
    if (body.ends_at) {
      const parsed = new Date(body.ends_at);
      if (!Number.isFinite(parsed.getTime()) || parsed.getTime() <= Date.now()) return fail("The end date must be in the future.", 400);
      endsAt = parsed.toISOString();
    }
    const driver = await fetch(cfg.supabaseUrl + "/rest/v1/profiles?select=id&id=eq." + body.driver_id, { headers: serviceHeaders(cfg), cache: "no-store" });
    if (!driver.ok || ((await driver.json()) as unknown[]).length !== 1) return fail("Driver not found.", 404);
    const created = await fetch(cfg.supabaseUrl + "/rest/v1/driver_suspensions", {
      method: "POST",
      headers: serviceHeaders(cfg, { Prefer: "return=representation" }),
      body: JSON.stringify({ driver_id: body.driver_id, reason: body.reason, note: note || null, ends_at: endsAt, created_by: user.id }),
      cache: "no-store",
    });
    if (!created.ok) return fail("Could not suspend the driver.", 502);
    return NextResponse.json({ ok: true, suspension: ((await created.json()) as unknown[])[0] }, { headers: { "Cache-Control": "no-store" } });
  }

  if (body.action === "lift") {
    if (typeof body.suspension_id !== "string" || !uuid.test(body.suspension_id)) return fail("Select a suspension.", 400);
    const note = typeof body.lift_note === "string" ? body.lift_note.trim() : "";
    if (note.length < 3 || note.length > 1000) return fail("Write why the suspension is lifted (3 to 1000 characters).", 400);
    const lifted = await fetch(cfg.supabaseUrl + "/rest/v1/driver_suspensions?id=eq." + body.suspension_id + "&lifted_at=is.null", {
      method: "PATCH",
      headers: serviceHeaders(cfg, { Prefer: "return=representation" }),
      body: JSON.stringify({ lifted_at: new Date().toISOString(), lifted_by: user.id, lift_note: note }),
      cache: "no-store",
    });
    if (!lifted.ok) return fail("Could not lift the suspension.", 502);
    if (((await lifted.json()) as unknown[]).length !== 1) return fail("This suspension is already lifted or does not exist.", 404);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  return fail("Unknown action.", 400);
}

import { NextResponse } from "next/server";

// Admin: taxi associations. Each one gets a share (default 1%) of the fare of its members' trips,
// taken out of TAXIYA's 5%. The admin creates associations, adds member drivers by email and
// marks the monthly payout as paid.
type User = { id: string; email?: string; email_confirmed_at?: string | null; confirmed_at?: string | null };

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

async function adminConfig(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const admins = (process.env.TAXIYA_ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  if (!supabaseUrl || !anonKey || !serviceKey) return { error: "Admin service is not configured.", status: 503 };
  if (admins.length === 0) return { error: "Set TAXIYA_ADMIN_EMAILS in the server environment.", status: 503 };
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return { error: "Authentication required.", status: 401 };
  const response = await fetch(supabaseUrl + "/auth/v1/user", { headers: { apikey: anonKey, Authorization: "Bearer " + token }, cache: "no-store" });
  if (!response.ok) return { error: "Invalid session.", status: 401 };
  const user = await response.json() as User;
  const email = user.email?.trim().toLowerCase();
  if (!user.id || !email || !(user.email_confirmed_at || user.confirmed_at) || !admins.includes(email)) {
    return { error: "Administrator access required.", status: 403 };
  }
  return { supabaseUrl, serviceKey, adminId: user.id };
}

const UUID = /^[0-9a-f-]{36}$/i;

async function rest(cfg: { supabaseUrl: string; serviceKey: string }, path: string, init: RequestInit = {}) {
  return fetch(cfg.supabaseUrl + path, {
    ...init,
    headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers || {}) },
    cache: "no-store",
  });
}

export async function GET(request: Request) {
  const cfg = await adminConfig(request);
  if ("error" in cfg) return fail(cfg.error as string, cfg.status as number);
  const [summary, members] = await Promise.all([
    rest(cfg, "/rest/v1/rpc/admin_association_summary", { method: "POST", body: "{}" }),
    rest(cfg, "/rest/v1/association_members?select=driver_id,association_id,joined_at,profiles:driver_id(full_name,phone)&order=joined_at.desc&limit=500"),
  ]);
  if (!summary.ok || !members.ok) return fail("Could not load associations.", 502);
  return NextResponse.json({ associations: await summary.json(), members: await members.json() }, { headers: { "Cache-Control": "no-store" } });
}

type Body = { action?: unknown; name?: unknown; zone?: unknown; contact_name?: unknown; contact_phone?: unknown; share_bps?: unknown; association_id?: unknown; email?: unknown; driver_id?: unknown };
const text = (value: unknown, max: number) => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null);

export async function POST(request: Request) {
  const cfg = await adminConfig(request);
  if ("error" in cfg) return fail(cfg.error as string, cfg.status as number);
  let body: Body;
  try { body = await request.json() as Body; } catch { return fail("Invalid request.", 400); }

  if (body.action === "create") {
    const name = text(body.name, 120);
    const share = typeof body.share_bps === "number" && Number.isInteger(body.share_bps) && body.share_bps >= 0 && body.share_bps <= 500 ? body.share_bps : 100;
    if (!name || name.length < 2) return fail("Name required.", 400);
    const response = await rest(cfg, "/rest/v1/taxi_associations", { method: "POST", body: JSON.stringify({ name, zone: text(body.zone, 120), contact_name: text(body.contact_name, 120), contact_phone: text(body.contact_phone, 40), share_bps: share }) });
    if (!response.ok) return fail(response.status === 409 ? "An association with this name already exists." : "Could not create the association.", response.status === 409 ? 409 : 502);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "add_member") {
    const email = text(body.email, 200)?.toLowerCase();
    if (typeof body.association_id !== "string" || !UUID.test(body.association_id) || !email) return fail("Invalid request.", 400);
    const lookup = await rest(cfg, "/auth/v1/admin/users?per_page=1000");
    if (!lookup.ok) return fail("Could not look up the driver.", 502);
    const users = (await lookup.json() as { users?: Array<{ id: string; email?: string }> }).users || [];
    const user = users.find((item) => item.email?.toLowerCase() === email);
    if (!user) return fail("No account with this email.", 404);
    const profile = await rest(cfg, "/rest/v1/profiles?select=role&id=eq." + user.id);
    const role = ((await profile.json().catch(() => [])) as Array<{ role?: string }>)[0]?.role;
    if (role !== "driver") return fail("This account is not a driver.", 409);
    const response = await rest(cfg, "/rest/v1/association_members?on_conflict=driver_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ driver_id: user.id, association_id: body.association_id }) });
    if (!response.ok) return fail("Could not add the driver.", 502);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "remove_member") {
    if (typeof body.driver_id !== "string" || !UUID.test(body.driver_id)) return fail("Invalid request.", 400);
    const response = await rest(cfg, "/rest/v1/association_members?driver_id=eq." + body.driver_id, { method: "DELETE" });
    if (!response.ok) return fail("Could not remove the driver.", 502);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "mark_paid") {
    if (typeof body.association_id !== "string" || !UUID.test(body.association_id)) return fail("Invalid request.", 400);
    const response = await rest(cfg, "/rest/v1/rpc/admin_mark_association_paid", { method: "POST", body: JSON.stringify({ p_association_id: body.association_id }) });
    if (!response.ok) return fail("Could not mark as paid.", 502);
    return NextResponse.json({ paid_cents: Number(await response.json()) || 0 });
  }

  return fail("Unknown action.", 400);
}

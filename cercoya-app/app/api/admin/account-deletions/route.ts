import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

const BUCKET = "taxiya-driver-documents";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(message: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error: message, ...extra }, { status, headers: { "Cache-Control": "no-store" } });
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
  if (!cfg) return { ok: false as const, error: "Account deletion is not configured.", status: 503 as const };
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

function serviceHeaders(cfg: NonNullable<ReturnType<typeof config>>) {
  return { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey, "Content-Type": "application/json" };
}

export async function GET(request: Request) {
  const access = await authorize(request);
  if (!access.ok) return fail(access.error, access.status);
  const { cfg } = access;
  const response = await fetch(
    cfg.supabaseUrl + "/rest/v1/account_deletion_requests?select=id,user_id,email_snapshot,status,requested_at,processed_at,note&order=requested_at.desc&limit=100",
    { headers: serviceHeaders(cfg), cache: "no-store" },
  );
  if (!response.ok) return fail("Could not load deletion requests.", 502);
  return NextResponse.json({ requests: await response.json() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const limited = rateLimit(request, "admin-account-deletions", 20, 60_000);
  if (limited) return limited;
  const access = await authorize(request);
  if (!access.ok) return fail(access.error, access.status);
  const { cfg, user } = access;

  let body: { action?: string; request_id?: string; note?: string };
  try { body = await request.json(); } catch { return fail("Invalid request.", 400); }
  if (!body.request_id || !uuid.test(body.request_id)) return fail("Invalid request id.", 400);

  const lookup = await fetch(
    cfg.supabaseUrl + "/rest/v1/account_deletion_requests?select=id,user_id,status&id=eq." + body.request_id + "&limit=1",
    { headers: serviceHeaders(cfg), cache: "no-store" },
  );
  if (!lookup.ok) return fail("Could not load the request.", 502);
  const found = (await lookup.json() as Array<{ id: string; user_id: string; status: string }>)[0];
  if (!found) return fail("Request not found.", 404);
  if (found.status !== "pending") return fail("This request was already processed.", 409);

  if (body.action === "reject") {
    const note = (body.note || "").trim().slice(0, 1000);
    if (note.length < 3) return fail("Write the reason for rejecting.", 422);
    const update = await fetch(cfg.supabaseUrl + "/rest/v1/account_deletion_requests?id=eq." + found.id + "&status=eq.pending", {
      method: "PATCH", headers: { ...serviceHeaders(cfg), Prefer: "return=minimal" },
      body: JSON.stringify({ status: "rejected", note, processed_at: new Date().toISOString(), processed_by: user.id }), cache: "no-store",
    });
    if (!update.ok) return fail("Could not reject the request.", 502);
    return NextResponse.json({ ok: true, status: "rejected" }, { headers: { "Cache-Control": "no-store" } });
  }

  if (body.action !== "complete") return fail("Unknown action.", 400);

  // 1. Read what must be removed outside the database, before the database forgets it.
  const planResponse = await fetch(cfg.supabaseUrl + "/rest/v1/rpc/account_deletion_plan", {
    method: "POST", headers: serviceHeaders(cfg), body: JSON.stringify({ p_user_id: found.user_id }), cache: "no-store",
  });
  if (!planResponse.ok) return fail("Could not prepare the deletion.", 502);
  const plan = await planResponse.json() as { is_admin: boolean; active_trip: boolean; storage_paths: string[]; stripe_customer_id: string | null; stripe_account_id: string | null };
  if (plan.is_admin) return fail("Administrator accounts cannot be deleted from here.", 409, { code: "ADMIN_ACCOUNT_PROTECTED" });
  if (plan.active_trip) return fail("The user has a trip in progress. Try again when it ends.", 409, { code: "ACTIVE_TRIP" });

  // 2. Anonymise the database (single transaction inside the function).
  const complete = await fetch(cfg.supabaseUrl + "/rest/v1/rpc/complete_account_deletion", {
    method: "POST", headers: serviceHeaders(cfg), body: JSON.stringify({ p_request_id: found.id, p_admin_id: user.id }), cache: "no-store",
  });
  if (!complete.ok) {
    const detail = await complete.text().catch(() => "");
    if (detail.includes("ACTIVE_TRIP")) return fail("The user has a trip in progress. Try again when it ends.", 409, { code: "ACTIVE_TRIP" });
    return fail("Could not anonymise the account. Nothing was changed.", 502);
  }

  // 3. Remove the rest. Failures are reported, never hidden: the administrator finishes them by hand.
  const warnings: string[] = [];
  const paths = (plan.storage_paths || []).filter((path) => typeof path === "string" && path.length > 0);
  if (paths.length > 0) {
    const removed = await fetch(cfg.supabaseUrl + "/storage/v1/object/" + BUCKET, {
      method: "DELETE", headers: serviceHeaders(cfg), body: JSON.stringify({ prefixes: paths }), cache: "no-store",
    }).catch(() => null);
    if (!removed || !removed.ok) warnings.push("STORAGE_FILES_NOT_REMOVED");
  }
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (plan.stripe_customer_id) {
    if (!stripeKey) warnings.push("STRIPE_CUSTOMER_NOT_REMOVED");
    else {
      const stripe = await fetch("https://api.stripe.com/v1/customers/" + encodeURIComponent(plan.stripe_customer_id), {
        method: "DELETE", headers: { Authorization: "Bearer " + stripeKey }, cache: "no-store",
      }).catch(() => null);
      if (!stripe || !(stripe.ok || stripe.status === 404)) warnings.push("STRIPE_CUSTOMER_NOT_REMOVED");
    }
  }
  if (plan.stripe_account_id) warnings.push("STRIPE_CONNECT_ACCOUNT_NEEDS_MANUAL_REVIEW");

  // The login is blocked and its email replaced. It is not deleted: trips and payments still point to it.
  const auth = await fetch(cfg.supabaseUrl + "/auth/v1/admin/users/" + found.user_id, {
    method: "PUT", headers: serviceHeaders(cfg),
    body: JSON.stringify({ email: "deleted-" + found.user_id + "@deleted.invalid", phone: "", ban_duration: "876000h", user_metadata: {}, app_metadata: { deleted: true } }), cache: "no-store",
  }).catch(() => null);
  if (!auth || !auth.ok) warnings.push("LOGIN_NOT_BLOCKED");

  return NextResponse.json({ ok: true, status: "completed", warnings }, { headers: { "Cache-Control": "no-store" } });
}

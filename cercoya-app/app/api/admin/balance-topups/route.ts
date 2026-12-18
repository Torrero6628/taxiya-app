import { NextResponse } from "next/server";

// Admin: driver commission-balance top-ups reported as bank transfers. Confirming one adds the
// amount to the driver's balance (append-only ledger, in the database function).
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

export async function GET(request: Request) {
  const cfg = await adminConfig(request);
  if ("error" in cfg) return fail(cfg.error as string, cfg.status as number);
  const headers = { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey };
  const response = await fetch(
    cfg.supabaseUrl + "/rest/v1/driver_topup_requests?select=id,driver_id,amount_cents,transfer_reference,status,admin_note,created_at,processed_at,profiles:driver_id(full_name,phone)&order=created_at.desc&limit=100",
    { headers, cache: "no-store" },
  );
  if (!response.ok) return fail("Could not load top-ups.", 502);
  return NextResponse.json({ requests: await response.json() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const cfg = await adminConfig(request);
  if ("error" in cfg) return fail(cfg.error as string, cfg.status as number);
  let body: { request_id?: unknown; approve?: unknown; note?: unknown };
  try { body = await request.json(); } catch { return fail("Invalid request.", 400); }
  if (typeof body.request_id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.request_id) || typeof body.approve !== "boolean") return fail("Invalid request.", 400);
  const note = typeof body.note === "string" ? body.note.slice(0, 500) : null;
  const response = await fetch(cfg.supabaseUrl + "/rest/v1/rpc/process_balance_topup", {
    method: "POST",
    headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey, "Content-Type": "application/json" },
    body: JSON.stringify({ p_request_id: body.request_id, p_admin_id: cfg.adminId, p_approve: body.approve, p_note: note }),
    cache: "no-store",
  });
  const result = await response.json().catch(() => null) as string | { message?: string } | null;
  if (!response.ok) {
    const message = result && typeof result === "object" && result.message ? result.message : "Top-up could not be processed.";
    return fail(message.includes("ADMIN_REQUIRED") ? "Your profile is not marked as administrator in the database." : message, response.status === 400 ? 409 : 502);
  }
  return NextResponse.json({ status: result }, { headers: { "Cache-Control": "no-store" } });
}

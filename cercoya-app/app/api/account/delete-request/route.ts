import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

const ACTIVE_TRIP_STATUSES = "requested,accepted,driver_arriving,in_progress";

function reply(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function currentUser(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !anonKey || !serviceKey) return { error: reply({ error: "Account deletion is not configured." }, 503) };
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return { error: reply({ error: "Authentication required." }, 401) };
  const response = await fetch(supabaseUrl + "/auth/v1/user", { headers: { apikey: anonKey, Authorization: "Bearer " + token }, cache: "no-store" });
  if (!response.ok) return { error: reply({ error: "Invalid session." }, 401) };
  const user = await response.json() as { id?: string; email?: string };
  if (!user.id) return { error: reply({ error: "Invalid session." }, 401) };
  const headers = { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" };
  return { supabaseUrl, headers, userId: user.id, email: user.email || null };
}

export async function GET(request: Request) {
  const who = await currentUser(request);
  if ("error" in who && who.error) return who.error;
  const { supabaseUrl, headers, userId } = who as Exclude<typeof who, { error: Response }>;
  const response = await fetch(supabaseUrl + "/rest/v1/account_deletion_requests?select=status,requested_at&status=eq.pending&user_id=eq." + userId + "&limit=1", { headers, cache: "no-store" });
  if (!response.ok) return reply({ error: "Could not check the request." }, 502);
  const rows = await response.json() as Array<{ status: string; requested_at: string }>;
  return reply({ pending: rows[0] || null }, 200);
}

export async function POST(request: Request) {
  const limited = rateLimit(request, "account-delete-request", 5, 600_000);
  if (limited) return limited;
  const who = await currentUser(request);
  if ("error" in who && who.error) return who.error;
  const { supabaseUrl, headers, userId, email } = who as Exclude<typeof who, { error: Response }>;

  let body: { confirm?: boolean };
  try { body = await request.json(); } catch { return reply({ error: "Invalid request." }, 400); }
  if (body.confirm !== true) return reply({ error: "Confirmation is required." }, 400);

  const active = await fetch(
    supabaseUrl + "/rest/v1/trips?select=id&or=(passenger_id.eq." + userId + ",assigned_driver_id.eq." + userId + ")&status=in.(" + ACTIVE_TRIP_STATUSES + ")&limit=1",
    { headers, cache: "no-store" },
  );
  if (!active.ok) return reply({ error: "Could not check your trips. Try again." }, 502);
  if (((await active.json()) as unknown[]).length > 0) {
    return reply({ error: "You have a ride in progress. Finish or cancel it before deleting your account.", code: "ACTIVE_TRIP" }, 409);
  }

  const created = await fetch(supabaseUrl + "/rest/v1/account_deletion_requests", {
    method: "POST",
    headers: { ...headers, Prefer: "return=representation" },
    body: JSON.stringify({ user_id: userId, email_snapshot: email }),
    cache: "no-store",
  });
  if (created.status === 409) return reply({ ok: true, already_requested: true }, 200);
  if (!created.ok) return reply({ error: "Could not register the request." }, 502);
  return reply({ ok: true, already_requested: false }, 200);
}

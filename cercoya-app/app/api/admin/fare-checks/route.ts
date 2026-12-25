import { NextResponse } from "next/server";

// Admin: the fare the driver entered next to what the passenger wrote, with the photo of the taximeter.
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
  try {
    const response = await rest(cfg, "/rest/v1/trips?select=id,completed_at,final_fare_cents,payment_method,pickup_address,destination_address,assigned_driver_id,trip_fare_checks(amount_cents,photo_path,reviewed_at)&status=eq.completed&order=completed_at.desc&limit=100");
    if (!response.ok) return fail("Fares could not be loaded.", 502);
    type Trip = { id: string; completed_at: string; final_fare_cents: number | null; payment_method: string | null; pickup_address: string; destination_address: string; assigned_driver_id: string | null; trip_fare_checks: { amount_cents: number; photo_path: string | null; reviewed_at: string | null } | null };
    const trips = await response.json() as Trip[];
    const ids = [...new Set(trips.flatMap((t) => t.assigned_driver_id || []))];
    const people = ids.length ? await (await rest(cfg, "/rest/v1/profiles?select=id,full_name&id=in.(" + ids.join(",") + ")")).json() as Array<{ id: string; full_name: string }> : [];
    const fares = await Promise.all(trips.map(async (t) => {
      const check = t.trip_fare_checks;
      let photo: string | null = null;
      if (check?.photo_path) {
        const signed = await rest(cfg, "/storage/v1/object/sign/fare-photos/" + check.photo_path, { method: "POST", body: JSON.stringify({ expiresIn: 900 }) });
        const url = signed.ok ? (await signed.json() as { signedURL?: string }).signedURL : null;
        if (url) photo = cfg.supabaseUrl + "/storage/v1" + url;
      }
      return { id: t.id, at: t.completed_at, driver: people.find((p) => p.id === t.assigned_driver_id)?.full_name || "—", route: t.pickup_address + " → " + t.destination_address, payment: t.payment_method, driver_cents: t.final_fare_cents, passenger_cents: check?.amount_cents ?? null, photo, reviewed: !!check?.reviewed_at };
    }));
    return NextResponse.json({ fares }, { headers: { "Cache-Control": "no-store" } });
  } catch { return fail("Fares could not be loaded.", 502); }
}

export async function POST(request: Request) {
  const cfg = await adminConfig(request);
  if ("error" in cfg) return fail(cfg.error as string, cfg.status as number);
  const body = await request.json().catch(() => ({})) as { trip_id?: string };
  if (!body.trip_id || !/^[0-9a-f-]{36}$/i.test(body.trip_id)) return fail("Invalid trip.", 400);
  const response = await rest(cfg, "/rest/v1/trip_fare_checks?trip_id=eq." + body.trip_id, { method: "PATCH", body: JSON.stringify({ reviewed_at: new Date().toISOString() }) });
  return response.ok ? NextResponse.json({ ok: true }) : fail("Could not be saved.", 502);
}

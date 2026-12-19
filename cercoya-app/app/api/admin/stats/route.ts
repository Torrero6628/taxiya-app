import { NextResponse } from "next/server";

// Admin: counters for the owner. Registrations, drivers waiting for review, trips and TAXIYA commission.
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

async function count(cfg: { supabaseUrl: string; serviceKey: string }, path: string) {
  const response = await rest(cfg, path, { method: "HEAD", headers: { Prefer: "count=exact" } });
  const range = response.headers.get("content-range") || "";
  const total = Number(range.split("/")[1]);
  return Number.isFinite(total) ? total : 0;
}

export async function GET(request: Request) {
  const cfg = await adminConfig(request);
  if ("error" in cfg) return fail(cfg.error as string, cfg.status as number);
  const now = Date.now();
  const day = new Date(now - 24 * 3600 * 1000).toISOString();
  const week = new Date(now - 7 * 24 * 3600 * 1000).toISOString();
  const month = new Date(now - 30 * 24 * 3600 * 1000).toISOString();
  const role = (r: string, since?: string) => "/rest/v1/profiles?select=id&role=eq." + r + (since ? "&created_at=gte." + encodeURIComponent(since) : "");
  try {
    const [passengers, passengersDay, passengersWeek, drivers, driversDay, driversWeek, pending, approved, tripsDone, tripsWeek, tripsOpen] = await Promise.all([
      count(cfg, role("passenger")), count(cfg, role("passenger", day)), count(cfg, role("passenger", week)),
      count(cfg, role("driver")), count(cfg, role("driver", day)), count(cfg, role("driver", week)),
      count(cfg, "/rest/v1/vehicles?select=id&verification_status=eq.pending"),
      count(cfg, "/rest/v1/vehicles?select=id&verification_status=eq.approved"),
      count(cfg, "/rest/v1/trips?select=id&status=eq.completed"),
      count(cfg, "/rest/v1/trips?select=id&status=eq.completed&completed_at=gte." + encodeURIComponent(week)),
      count(cfg, "/rest/v1/trips?select=id&status=in.(requested,accepted,driver_arriving,in_progress)"),
    ]);
    const [feesRes, citiesRes, latestRes, pendingRes] = await Promise.all([
      rest(cfg, "/rest/v1/trips?select=platform_fee_cents,completed_at&status=eq.completed&completed_at=gte." + encodeURIComponent(month) + "&limit=10000"),
      rest(cfg, "/rest/v1/profiles?select=city,role&limit=10000"),
      rest(cfg, "/rest/v1/profiles?select=full_name,email,phone,role,city,created_at&order=created_at.desc&limit=15"),
      rest(cfg, "/rest/v1/vehicles?select=id,make,model,plate_number,service_type,created_at,profiles:driver_id(full_name,phone,email)&verification_status=eq.pending&order=created_at.desc&limit=50"),
    ]);
    const fees = feesRes.ok ? await feesRes.json() as { platform_fee_cents: number | null; completed_at: string | null }[] : [];
    const feeMonth = fees.reduce((sum, row) => sum + (Number(row.platform_fee_cents) || 0), 0);
    const feeWeek = fees.filter((row) => row.completed_at && row.completed_at >= week).reduce((sum, row) => sum + (Number(row.platform_fee_cents) || 0), 0);
    const cityRows = citiesRes.ok ? await citiesRes.json() as { city: string | null; role: string | null }[] : [];
    const cityMap = new Map<string, { passengers: number; drivers: number }>();
    for (const row of cityRows) {
      const name = (row.city || "—").trim() || "—";
      const key = name.toLocaleLowerCase("es");
      const entry = cityMap.get(key) || { passengers: 0, drivers: 0, name } as { passengers: number; drivers: number; name?: string };
      if (row.role === "driver") entry.drivers += 1; else if (row.role === "passenger") entry.passengers += 1;
      cityMap.set(key, entry);
    }
    const cities = [...cityMap.values()].map((entry) => ({ city: (entry as { name?: string }).name || "—", passengers: entry.passengers, drivers: entry.drivers }))
      .sort((a, b) => (b.passengers + b.drivers) - (a.passengers + a.drivers)).slice(0, 20);
    return NextResponse.json({
      passengers: { total: passengers, day: passengersDay, week: passengersWeek },
      drivers: { total: drivers, day: driversDay, week: driversWeek },
      vehicles: { pending, approved },
      trips: { completed: tripsDone, week: tripsWeek, open: tripsOpen },
      commission_cents: { week: feeWeek, month: feeMonth },
      cities,
      latest: latestRes.ok ? await latestRes.json() : [],
      pending_vehicles: pendingRes.ok ? await pendingRes.json() : [],
      generated_at: new Date().toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail("Could not load statistics.", 502);
  }
}

import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

async function getAdmin(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !anonKey || !serviceKey) return { error: "Server authentication is not configured.", status: 503 as const };
  const cookie = (request.headers.get("cookie") || "").split(";").map((part) => part.trim()).find((part) => part.startsWith("taxiya_access="));
  const token = cookie ? decodeURIComponent(cookie.slice("taxiya_access=".length)) : "";
  if (!token) return { error: "Authentication required.", status: 401 as const };
  const auth = await fetch(supabaseUrl + "/auth/v1/user", { headers: { apikey: anonKey, Authorization: "Bearer " + token }, cache: "no-store" });
  if (!auth.ok) return { error: "Session is invalid.", status: 401 as const };
  const user = await auth.json() as { id?: string };
  if (!user.id) return { error: "Authentication required.", status: 401 as const };
  const profileResponse = await fetch(supabaseUrl + "/rest/v1/profiles?select=is_admin&id=eq." + encodeURIComponent(user.id) + "&limit=1", {
    headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }, cache: "no-store",
  });
  if (!profileResponse.ok) return { error: "Administrator access could not be verified.", status: 503 as const };
  const profiles = await profileResponse.json() as Array<{ is_admin?: boolean }>;
  if (profiles[0]?.is_admin !== true) return { error: "Administrator access required.", status: 403 as const };
  return { supabaseUrl, serviceKey, userId: user.id };
}

function validMoney(value: unknown, min = 0) {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= 1000000;
}

function validOptionalMoney(value: unknown) {
  return value === null || validMoney(value);
}

export async function GET(request: Request) {
  const admin = await getAdmin(request);
  if ("error" in admin) return fail(admin.error, admin.status);
  const response = await fetch(admin.supabaseUrl + "/rest/v1/ride_tariff_settings?select=*&order=province.asc", {
    headers: { apikey: admin.serviceKey, Authorization: "Bearer " + admin.serviceKey }, cache: "no-store",
  });
  if (!response.ok) return fail("Could not load tariff settings.", 503);
  const auditResponse = await fetch(
    admin.supabaseUrl + "/rest/v1/ride_tariff_audit_log?select=id,province,operation,actor_id,changed_at,old_values,new_values&order=changed_at.desc&limit=100",
    { headers: { apikey: admin.serviceKey, Authorization: "Bearer " + admin.serviceKey }, cache: "no-store" },
  );
  if (!auditResponse.ok) return fail("Tariff audit history could not be loaded.", 503);
  return NextResponse.json(
    { tariffs: await response.json(), audit: await auditResponse.json() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PUT(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) return fail("Cross-origin request rejected.", 403);
  const admin = await getAdmin(request);
  if ("error" in admin) return fail(admin.error, admin.status);
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || typeof body.province !== "string" || body.province.trim().length < 2 || body.province.length > 80 ||
      typeof body.is_active !== "boolean" ||
      !validOptionalMoney(body.base_fare_cents) || !validOptionalMoney(body.per_km_cents) ||
      !validOptionalMoney(body.per_minute_cents) || !validOptionalMoney(body.minimum_fare_cents) ||
      !body.category_multipliers || typeof body.category_multipliers !== "object" || Array.isArray(body.category_multipliers) ||
      !body.extra_fees_cents || typeof body.extra_fees_cents !== "object" || Array.isArray(body.extra_fees_cents)) {
    return fail("Invalid tariff settings.", 400);
  }
  const categories = body.category_multipliers as Record<string, unknown>;
  const allowedCategories = ["standard", "estate", "minivan", "premium", "wheelchair_accessible"];
  if (!allowedCategories.every((key) => categories[key] === undefined || (typeof categories[key] === "number" && Number.isFinite(categories[key]) && categories[key] >= 1 && categories[key] <= 5)) ||
      categories.standard !== 1) return fail("Category multipliers must include standard=1 and values from 1 to 5.", 400);
  if (body.is_active === true && (
      !validMoney(body.base_fare_cents) || !validMoney(body.per_km_cents) ||
      !validMoney(body.per_minute_cents) || !validMoney(body.minimum_fare_cents, 1) ||
      !allowedCategories.every((key) => typeof categories[key] === "number")
  )) return fail("An active tariff needs all base prices and all five vehicle category multipliers.", 400);
  const fees = body.extra_fees_cents as Record<string, unknown>;
  const allowedFees = ["child_seat_infant", "child_seat_child", "child_seat_booster", "pet", "airport_meet_greet", "oversized_luggage"];
  if (Object.keys(fees).some((key) => !allowedFees.includes(key)) || Object.values(fees).some((value) => !validMoney(value))) return fail("Invalid extra service fees.", 400);
  const payload = {
    province: body.province.trim(), is_active: body.is_active,
    base_fare_cents: body.base_fare_cents, per_km_cents: body.per_km_cents,
    per_minute_cents: body.per_minute_cents, minimum_fare_cents: body.minimum_fare_cents,
    category_multipliers: categories, extra_fees_cents: fees, updated_by: admin.userId, updated_at: new Date().toISOString(),
  };
  const response = await fetch(admin.supabaseUrl + "/rest/v1/ride_tariff_settings?on_conflict=province", {
    method: "POST",
    headers: { apikey: admin.serviceKey, Authorization: "Bearer " + admin.serviceKey, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(payload), cache: "no-store",
  });
  if (!response.ok) return fail("Could not save tariff settings.", 503);
  const rows = await response.json();
  return NextResponse.json({ tariff: rows[0] }, { headers: { "Cache-Control": "no-store" } });
}

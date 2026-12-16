import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

async function getAdmin(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return { error: "Admin service is not configured.", status: 503 as const };
  const cookie = (request.headers.get("cookie") || "").split(";").map(v => v.trim()).find(v => v.startsWith("taxiya_access="));
  const token = cookie ? decodeURIComponent(cookie.slice("taxiya_access=".length)) : "";
  if (!token) return { error: "Authentication required.", status: 401 as const };
  const auth = await fetch(url + "/auth/v1/user", { headers: { apikey: anon, Authorization: "Bearer " + token }, cache: "no-store" });
  if (!auth.ok) return { error: "Invalid session.", status: 401 as const };
  const user = await auth.json() as { id?: string };
  if (!user.id) return { error: "Authentication required.", status: 401 as const };
  const check = await fetch(url + "/rest/v1/profiles?select=is_admin&id=eq." + encodeURIComponent(user.id) + "&limit=1", { headers: { apikey: service, Authorization: "Bearer " + service }, cache: "no-store" });
  if (!check.ok) return { error: "Administrator access could not be verified.", status: 503 as const };
  const rows = await check.json() as Array<{ is_admin?: boolean }>;
  if (rows[0]?.is_admin !== true) return { error: "Administrator access required.", status: 403 as const };
  return { url, service, userId: user.id };
}
const sameOrigin = (request: Request) => {
  const origin = request.headers.get("origin");
  try { return !!origin && new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
};
const integerOrNull = (v: unknown, min = 0) => v === null || (typeof v === "number" && Number.isInteger(v) && v >= min && v <= 10000000);
const validDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export async function GET(request: Request) {
  const admin = await getAdmin(request);
  if ("error" in admin) return fail(admin.error, admin.status);
  const [tariffs, audit] = await Promise.all([
    fetch(admin.url + "/rest/v1/taxi_meter_tariffs?select=*&order=province.asc,effective_from.desc", { headers: { apikey: admin.service, Authorization: "Bearer " + admin.service }, cache: "no-store" }),
    fetch(admin.url + "/rest/v1/taxi_meter_tariff_audit?select=id,tariff_id,operation,actor_id,changed_at,old_values,new_values&order=changed_at.desc&limit=100", { headers: { apikey: admin.service, Authorization: "Bearer " + admin.service }, cache: "no-store" }),
  ]);
  if (!tariffs.ok || !audit.ok) return fail("Could not load taxi meter tariffs or audit history.", 502);
  return NextResponse.json({ tariffs: await tariffs.json(), audit: await audit.json() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Cross-origin request rejected.", 403);
  const admin = await getAdmin(request);
  if ("error" in admin) return fail(admin.error, admin.status);
  const b = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!b || !["municipality","province","autonomous_community"].includes(String(b.jurisdiction_type)) ||
      typeof b.jurisdiction_code !== "string" || b.jurisdiction_code.trim().length < 2 || b.jurisdiction_code.length > 80 ||
      typeof b.jurisdiction_name !== "string" || b.jurisdiction_name.trim().length < 2 || b.jurisdiction_name.length > 120 ||
      typeof b.province !== "string" || b.province.trim().length < 2 || b.province.length > 80 ||
      typeof b.tariff_code !== "string" || b.tariff_code.trim().length < 1 || b.tariff_code.length > 40 ||
      typeof b.tariff_name !== "string" || b.tariff_name.trim().length < 2 || b.tariff_name.length > 120 ||
      !validDate(b.effective_from) || (b.effective_to !== null && b.effective_to !== "" && !validDate(b.effective_to)) ||
      !["draft","verified","active","retired"].includes(String(b.status)) ||
      !integerOrNull(b.start_fare_cents) || !integerOrNull(b.minimum_fare_cents,1) ||
      !integerOrNull(b.distance_unit_meters,1) || !integerOrNull(b.distance_unit_fare_cents) ||
      !integerOrNull(b.time_unit_seconds,1) || !integerOrNull(b.time_unit_fare_cents) ||
      !integerOrNull(b.waiting_minute_fare_cents) ||
      !b.extras_cents || typeof b.extras_cents !== "object" || Array.isArray(b.extras_cents) ||
      Object.values(b.extras_cents as Record<string, unknown>).some(v => typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 10000000)) {
    return fail("Invalid taxi tariff data. Check jurisdiction, dates and meter units.", 400);
  }
  const sourceUrl = typeof b.official_source_url === "string" ? b.official_source_url.trim() : "";
  const sourceTitle = typeof b.official_source_title === "string" ? b.official_source_title.trim() : "";
  if (b.status !== "draft" && (!/^https:\/\//i.test(sourceUrl) || sourceTitle.length < 3)) {
    return fail("A verified official HTTPS source and its title are required before verification or activation.", 400);
  }
  const verified = b.status === "verified" || b.status === "active";
  const payload = {
    jurisdiction_type: b.jurisdiction_type, jurisdiction_code: b.jurisdiction_code.trim(),
    jurisdiction_name: b.jurisdiction_name.trim(), province: b.province.trim(),
    tariff_code: b.tariff_code.trim(), tariff_name: b.tariff_name.trim(),
    effective_from: b.effective_from, effective_to: b.effective_to || null,
    start_fare_cents: b.start_fare_cents, minimum_fare_cents: b.minimum_fare_cents,
    distance_unit_meters: b.distance_unit_meters, distance_unit_fare_cents: b.distance_unit_fare_cents,
    time_unit_seconds: b.time_unit_seconds, time_unit_fare_cents: b.time_unit_fare_cents,
    waiting_minute_fare_cents: b.waiting_minute_fare_cents,
    extras_cents: b.extras_cents, status: b.status,
    official_source_url: sourceUrl || null, official_source_title: sourceTitle || null,
    verified_at: verified ? new Date().toISOString() : null, verified_by: verified ? admin.userId : null,
    updated_at: new Date().toISOString(),
  };
  const response = await fetch(admin.url + "/rest/v1/taxi_meter_tariffs", {
    method: "POST", headers: { apikey: admin.service, Authorization: "Bearer " + admin.service, "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify(payload), cache: "no-store",
  });
  if (!response.ok) return fail("Could not save taxi tariff. Check dates, required meter values and active tariff constraints.", 409);
  const rows = await response.json() as unknown[];
  return NextResponse.json({ tariff: rows[0] }, { status: 201, headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return fail("Cross-origin request rejected.", 403);
  const admin = await getAdmin(request);
  if ("error" in admin) return fail(admin.error, admin.status);
  const b = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!b || typeof b.id !== "string" || !/^[0-9a-f-]{36}$/i.test(b.id) || !["draft","verified","active","retired"].includes(String(b.status))) return fail("Invalid tariff status update.", 400);
  const currentResponse = await fetch(admin.url + "/rest/v1/taxi_meter_tariffs?select=*&id=eq." + encodeURIComponent(b.id) + "&limit=1", { headers: { apikey: admin.service, Authorization: "Bearer " + admin.service }, cache: "no-store" });
  if (!currentResponse.ok) return fail("Could not load tariff.", 502);
  const rows = await currentResponse.json() as Array<Record<string, unknown>>;
  const current = rows[0];
  if (!current) return fail("Tariff not found.", 404);
  if (b.status === "verified" || b.status === "active") {
    if (typeof current.official_source_url !== "string" || !current.official_source_url.startsWith("https://") || typeof current.official_source_title !== "string" || current.official_source_title.length < 3) return fail("Add an official HTTPS source before verification.", 409);
  }
  const payload = { status: b.status, verified_at: b.status === "verified" || b.status === "active" ? new Date().toISOString() : current.verified_at, verified_by: b.status === "verified" || b.status === "active" ? admin.userId : current.verified_by, updated_at: new Date().toISOString() };
  const update = await fetch(admin.url + "/rest/v1/taxi_meter_tariffs?id=eq." + encodeURIComponent(b.id), { method: "PATCH", headers: { apikey: admin.service, Authorization: "Bearer " + admin.service, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(payload), cache: "no-store" });
  if (!update.ok) return fail("Tariff status change rejected by validation.", 409);
  return NextResponse.json({ tariff: (await update.json() as unknown[])[0] }, { headers: { "Cache-Control": "no-store" } });
}

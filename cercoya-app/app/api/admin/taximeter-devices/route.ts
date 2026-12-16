import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";

type User = { id: string; email?: string; email_confirmed_at?: string | null; confirmed_at?: string | null };
const PROVIDERS = new Set(["spartan_titan", "taxitronic", "hale", "other"]);

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function hasSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

async function adminConfig(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !anonKey || !serviceKey) return { error: "Admin service is not configured.", status: 503 as const };
  const cookieHeader = request.headers.get("cookie") || "";
  const accessCookie = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith("taxiya_access="));
  const token = accessCookie ? decodeURIComponent(accessCookie.slice("taxiya_access=".length)) : "";
  if (!token) return { error: "Authentication required.", status: 401 as const };
  const response = await fetch(supabaseUrl + "/auth/v1/user", {
    headers: { apikey: anonKey, Authorization: "Bearer " + token },
    cache: "no-store",
  });
  if (!response.ok) return { error: "Invalid session.", status: 401 as const };
  const user = await response.json() as User;
  if (!user.id || !(user.email_confirmed_at || user.confirmed_at)) return { error: "Confirmed administrator session required.", status: 403 as const };
  const profileResponse = await fetch(supabaseUrl + "/rest/v1/profiles?select=is_admin&id=eq." + encodeURIComponent(user.id) + "&limit=1", {
    headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey },
    cache: "no-store",
  });
  if (!profileResponse.ok) return { error: "Administrator access could not be verified.", status: 503 as const };
  const profiles = await profileResponse.json() as Array<{ is_admin?: boolean }>;
  if (profiles[0]?.is_admin !== true) return { error: "Administrator access required.", status: 403 as const };
  return { supabaseUrl, serviceKey };
}

export async function GET(request: Request) {
  const cfg = await adminConfig(request);
  if ("error" in cfg && typeof cfg.error === "string") return fail(cfg.error, cfg.status ?? 500);
  try {
    const [vehiclesResponse, devicesResponse, tariffsResponse, deviceTariffsResponse, coverageResponse, codeMappingsResponse] = await Promise.all([
      fetch(cfg.supabaseUrl + "/rest/v1/vehicles?select=id,service_type,make,model,plate_number,service_province,service_autonomous_community,service_area,verification_status&service_type=eq.taxi&verification_status=eq.approved&order=created_at.desc", {
        headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store",
      }),
      fetch(cfg.supabaseUrl + "/rest/v1/taximeter_devices?select=id,vehicle_id,provider,device_id,tariff_id,is_active,active_trip_id,created_at&order=created_at.desc", {
        headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store",
      }),
      fetch(cfg.supabaseUrl + "/rest/v1/taxi_meter_tariffs?select=id,jurisdiction_type,jurisdiction_name,province,tariff_code,tariff_name,effective_from,effective_to,status&status=eq.active&order=province.asc,effective_from.desc", {
        headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store",
      }),
      fetch(cfg.supabaseUrl + "/rest/v1/taximeter_device_tariffs?select=device_id,tariff_id", {
        headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store",
      }),
      fetch(cfg.supabaseUrl + "/rest/v1/taxi_meter_tariff_coverage?select=tariff_id,province,municipality", {
        headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store",
      }),
    ]);
    if (!vehiclesResponse.ok || !devicesResponse.ok || !tariffsResponse.ok || !deviceTariffsResponse.ok || !coverageResponse.ok || !codeMappingsResponse.ok) return fail("Could not load approved taxis, taximeter devices and tariffs.", 502);
    const [vehicles, rawDevices, rawTariffs, deviceTariffs, coverage, codeMappings] = await Promise.all([vehiclesResponse.json(), devicesResponse.json(), tariffsResponse.json(), deviceTariffsResponse.json(), coverageResponse.json(), codeMappingsResponse.json()]) as [unknown[], Array<Record<string, unknown>>, Array<Record<string, unknown>>, Array<{device_id:string;tariff_id:string}>, Array<{tariff_id:string;province:string;municipality:string}>, Array<{device_id:string;tariff_id:string;provider_tariff_code:string}>];
    const devices = rawDevices.map((device) => ({ ...device, tariff_ids: deviceTariffs.filter((row) => row.device_id === device.id).map((row) => row.tariff_id), tariff_codes: codeMappings.filter((row) => row.device_id === device.id) }));
    const tariffs = rawTariffs.map((tariff) => ({ ...tariff, coverage_municipalities: coverage.filter((row) => row.tariff_id === tariff.id && row.province === tariff.province).map((row) => row.municipality) }));
    return NextResponse.json({ vehicles, devices, tariffs }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail("Could not load taximeter devices.", 500);
  }
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return fail("Cross-origin admin changes are not allowed.", 403);
  const cfg = await adminConfig(request);
  if ("error" in cfg && typeof cfg.error === "string") return fail(cfg.error, cfg.status ?? 500);
  try {
    const body = await request.json() as {
      action?: string;
      vehicle_id?: string;
      provider?: string;
      device_id?: string;
      tariff_ids?: string[];
    };

    if (body.action === "map_tariff_codes") {
      if (!body.device_id || !/^[0-9a-f-]{36}$/i.test(body.device_id) ||
          !Array.isArray(body.tariff_codes) || body.tariff_codes.length < 1 || body.tariff_codes.length > 30 ||
          body.tariff_codes.some((row) => !row || typeof row.tariff_id !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(row.tariff_id) ||
            typeof row.provider_tariff_code !== "string" || !/^[A-Za-z0-9._-]{1,32}$/.test(row.provider_tariff_code)) ||
          new Set(body.tariff_codes.map((row) => row.tariff_id.toLowerCase())).size !== body.tariff_codes.length ||
          new Set(body.tariff_codes.map((row) => row.provider_tariff_code.toUpperCase())).size !== body.tariff_codes.length) {
        return fail("Provide one unique physical meter code for every assigned tariff.", 400);
      }
      const deviceResponse = await fetch(cfg.supabaseUrl + "/rest/v1/taximeter_devices?select=id,is_active&id=eq." + encodeURIComponent(body.device_id), {
        headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store",
      });
      if (!deviceResponse.ok) return fail("Could not verify the taximeter device.", 502);
      const deviceRows = await deviceResponse.json() as Array<{ id: string; is_active: boolean }>;
      if (!deviceRows[0] || !deviceRows[0].is_active) return fail("Only an active registered device can receive tariff-code mappings.", 409);
      const mappingResponse = await fetch(cfg.supabaseUrl + "/rest/v1/rpc/set_taximeter_device_tariff_codes", {
        method: "POST",
        headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey, "Content-Type": "application/json" },
        body: JSON.stringify({ p_device_id: body.device_id, p_codes: body.tariff_codes }),
        cache: "no-store",
      });
      if (!mappingResponse.ok) return fail("Tariff-code mapping must cover every assigned tariff exactly once.", 409);
      const mappedCount = await mappingResponse.json() as number;
      return NextResponse.json({ mapped: true, mapped_count: mappedCount }, { headers: { "Cache-Control": "no-store" } });
    }

    if (body.action === "disable") {
      if (!body.device_id || !/^[0-9a-f-]{36}$/i.test(body.device_id)) return fail("Invalid taximeter device.", 400);
      const response = await fetch(
        cfg.supabaseUrl + "/rest/v1/taximeter_devices?id=eq." + encodeURIComponent(body.device_id) + "&active_trip_id=is.null",
        {
          method: "PATCH",
          headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey, "Content-Type": "application/json", Prefer: "return=representation" },
          body: JSON.stringify({ is_active: false, updated_at: new Date().toISOString() }),
          cache: "no-store",
        },
      );
      if (!response.ok) return fail("Could not disable the device.", 502);
      const rows = await response.json() as Array<{ id: string }>;
      if (rows.length === 0) return fail("Device not found or currently assigned to an active trip.", 409);
      return NextResponse.json({ disabled: true });
    }

    if (body.action !== "register" || !body.vehicle_id || !/^[0-9a-f-]{36}$/i.test(body.vehicle_id) ||
        typeof body.provider !== "string" || !PROVIDERS.has(body.provider) ||
        typeof body.device_id !== "string" || body.device_id.trim().length < 3 || body.device_id.trim().length > 160 ||
        !Array.isArray(body.tariff_ids) || body.tariff_ids.length < 1 || body.tariff_ids.length > 30 || body.tariff_ids.some((id) => typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) || new Set(body.tariff_ids).size !== body.tariff_ids.length) {
      return fail("Choose an approved Taxi vehicle, provider and valid device identifier.", 400);
    }

    const vehicleResponse = await fetch(
      cfg.supabaseUrl + "/rest/v1/vehicles?select=id,service_type,verification_status,service_province,service_autonomous_community,service_area&id=eq." + encodeURIComponent(body.vehicle_id),
      { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
    );
    if (!vehicleResponse.ok) return fail("Could not verify the vehicle.", 502);
    const vehicles = await vehicleResponse.json() as Array<{ id: string; service_type: string; verification_status: string; service_province: string | null; service_autonomous_community: string | null; service_area: string | null }>;
    const vehicle = vehicles[0];
    if (!vehicle || vehicle.service_type !== "taxi" || vehicle.verification_status !== "approved") {
      return fail("A taximeter can only be registered to an approved Taxi vehicle.", 409);
    }

    const tariffIds = body.tariff_ids as string[];
    const tariffFilter = "in.(" + tariffIds.map((id) => id.toLowerCase()).join(",") + ")";
    const [tariffResponse, coverageResponse] = await Promise.all([
      fetch(cfg.supabaseUrl + "/rest/v1/taxi_meter_tariffs?select=id,jurisdiction_type,jurisdiction_name,province,status,effective_from,effective_to&id=" + encodeURIComponent(tariffFilter) + "&status=eq.active", { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" }),
      fetch(cfg.supabaseUrl + "/rest/v1/taxi_meter_tariff_coverage?select=tariff_id,province,municipality&tariff_id=" + encodeURIComponent(tariffFilter), { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" }),
    ]);
    if (!tariffResponse.ok || !coverageResponse.ok) return fail("Could not verify the official tariff package.", 502);
    const [tariffs, coverage] = await Promise.all([tariffResponse.json(), coverageResponse.json()]) as [
      Array<{ id: string; jurisdiction_type: string; jurisdiction_name: string; province: string; status: string; effective_from: string; effective_to: string | null }>,
      Array<{ tariff_id: string; province: string; municipality: string }>
    ];
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
    const same = (a: string | null | undefined, b: string | null | undefined) => (a || "").trim().toLocaleLowerCase("es") === (b || "").trim().toLocaleLowerCase("es");
    const validPackage = tariffs.length === tariffIds.length && tariffs.every((tariff) => {
      const territoryMatches = same(tariff.province, vehicle.service_province) && (
        tariff.jurisdiction_type === "province" ||
        (tariff.jurisdiction_type === "municipality" && (same(tariff.jurisdiction_name, vehicle.service_area) ||
          coverage.some((row) => row.tariff_id === tariff.id && same(row.province, vehicle.service_province) && same(row.municipality, vehicle.service_area)))) ||
        (tariff.jurisdiction_type === "autonomous_community" && same(tariff.jurisdiction_name, vehicle.service_autonomous_community))
      );
      return tariff.status === "active" && tariff.effective_from <= today && (!tariff.effective_to || tariff.effective_to >= today) && territoryMatches;
    });
    if (!validPackage) return fail("Every selected tariff must be active today and match the vehicle's registered territory.", 409);

    const secret = randomBytes(32).toString("hex");
    const registerResponse = await fetch(cfg.supabaseUrl + "/rest/v1/rpc/register_taximeter_device_with_tariffs", {
      method: "POST",
      headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey, "Content-Type": "application/json" },
      body: JSON.stringify({ p_vehicle_id: vehicle.id, p_provider: body.provider, p_device_id: body.device_id.trim(), p_webhook_secret: secret, p_tariff_ids: tariffIds }),
      cache: "no-store",
    });
    if (!registerResponse.ok) {
      const details = await registerResponse.text();
      return fail(details.includes("already exists") ? "This taximeter device is already registered." : "Could not register the taximeter or its complete tariff package.", 409);
    }
    const deviceIdValue = await registerResponse.json() as string;
    return NextResponse.json({
      registered: true,
      device: { id: deviceIdValue, vehicle_id: vehicle.id, provider: body.provider, device_id: body.device_id.trim(), tariff_ids: tariffIds },
      webhook_secret: secret,
      note: "Copy this secret now. It is shown only once and must be configured in the approved gateway.",
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail("Could not process taximeter registration.", 500);
  }
}

import { NextResponse } from "next/server";

const COOKIE_OPTIONS = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
}
function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Invalid request origin.", 403);
  const cfg = config();
  if (!cfg) return fail("Registration is not configured.", 503);
  const body = await request.json().catch(() => null) as {
    fullName?: string; phone?: string; email?: string; password?: string; city?: string; role?: string;
    service?: string; make?: string; model?: string; plate?: string; permit?: string;
    permitHolder?: string; permitAuthority?: string; permitValidUntil?: string; serviceProvince?: string;
  } | null;
  const fullName = body?.fullName?.trim() || "";
  const phone = body?.phone?.trim() || "";
  const email = body?.email?.trim() || "";
  const password = body?.password || "";
  const city = body?.city?.trim() || "";
  const role = body?.role;
  const driver = role === "driver";
  if (!fullName || fullName.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || password.length < 8 || password.length > 1024 || !city || city.length > 100 || !["passenger","driver"].includes(role || "")) {
    return fail("Check the required registration details.", 400);
  }
  const service = body?.service;
  const make = body?.make?.trim() || "";
  const model = body?.model?.trim() || "";
  const plate = body?.plate?.trim().toUpperCase() || "";
  const permit = body?.permit?.trim() || "";
  const serviceProvince = body?.serviceProvince?.trim() || "";
  const permitHolder = body?.permitHolder?.trim() || "";
  const permitAuthority = body?.permitAuthority?.trim() || "";
  const permitValidUntil = body?.permitValidUntil || "";
  const expiryDate = /^\\d{4}-\\d{2}-\\d{2}$/.test(permitValidUntil) ? new Date(permitValidUntil + "T00:00:00.000Z") : null;
  const validExpiry = Boolean(expiryDate && !Number.isNaN(expiryDate.getTime()) && expiryDate.toISOString().slice(0, 10) === permitValidUntil);
  if (driver && (!["taxi","vtc"].includes(service || "") || !make || make.length > 80 || !model || model.length > 80 || !plate || plate.length > 20 || !permit || permit.length > 120 || !serviceProvince || serviceProvince.length > 100 || !permitHolder || permitHolder.length > 120 || !permitAuthority || permitAuthority.length > 160 || !validExpiry)) {
    return fail("Driver registration requires valid service, vehicle and permit details.", 400);
  }
  if (phone.length > 32) return fail("Phone number is too long.", 400);
  const redirectTo = new URL("/auth/callback?role=" + role, new URL(request.url).origin).toString();
  try {
    const response = await fetch(cfg.url + "/auth/v1/signup?redirect_to=" + encodeURIComponent(redirectTo), {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: cfg.key },
      body: JSON.stringify({
        email, password,
        data: {
          role, full_name: fullName, phone: phone || null, city,
          service_type: driver ? service : null,
          vehicle_make: driver ? make : null,
          vehicle_model: driver ? model : null,
          plate_number: driver ? plate : null,
          permit_reference: driver ? permit : null,
          permit_holder_name: driver ? permitHolder : null,
          permit_issuing_authority: driver ? permitAuthority : null,
          permit_valid_until: driver ? permitValidUntil : null,
          service_province: driver ? serviceProvince : null,
        },
      }),
      cache: "no-store",
    });
    const result = await response.json().catch(() => null) as {
      access_token?: string; refresh_token?: string; expires_in?: number; user?: { id?: string };
      msg?: string; message?: string; error_description?: string;
    } | null;
    if (!response.ok) return fail(result?.msg || result?.message || result?.error_description || "Registration could not be completed.", response.status);
    if (!result?.user?.id) return fail("Registration did not return a user account.", 502);
    if (!result.access_token || !result.refresh_token) {
      return NextResponse.json({ user_id: result.user.id, confirmation_required: true }, { headers: { "Cache-Control": "no-store" } });
    }
    const refreshed = await fetch(cfg.url + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: cfg.key },
      body: JSON.stringify({ refresh_token: result.refresh_token }),
      cache: "no-store",
    });
    const rotated = await refreshed.json().catch(() => null) as {
      access_token?: string; refresh_token?: string; expires_in?: number; user?: { id?: string };
    } | null;
    if (!refreshed.ok || !rotated?.access_token || !rotated.refresh_token || rotated.user?.id !== result.user.id) {
      return fail("Account created, but a secure session could not be established. Sign in after confirming your email.", 502);
    }
    const out = NextResponse.json({ user_id: result.user.id, authenticated: true }, { headers: { "Cache-Control": "no-store" } });
    out.cookies.set("taxiya_access", rotated.access_token, { ...COOKIE_OPTIONS, maxAge: Math.min(rotated.expires_in || 3600, 3600) });
    out.cookies.set("taxiya_refresh", rotated.refresh_token, { ...COOKIE_OPTIONS, maxAge: 60 * 60 * 24 * 30 });
    return out;
  } catch {
    return fail("Could not connect to the registration service.", 502);
  }
}

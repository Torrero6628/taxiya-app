import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

async function setSession(accessToken: string, refreshToken: string, expiresIn = 3600) {
  const jar = await cookies();
  jar.set("taxiya_access", accessToken, { ...COOKIE_OPTIONS, maxAge: Math.min(expiresIn, 3600) });
  jar.set("taxiya_refresh", refreshToken, { ...COOKIE_OPTIONS, maxAge: 60 * 60 * 24 * 30 });
}

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const cfg = config();
  if (!cfg) return NextResponse.json({ error: "Authentication is not configured." }, { status: 503 });
  try {
    const body = await request.json() as { access_token?: string; refresh_token?: string; expires_in?: number };
    if (!body.access_token || !body.refresh_token || body.access_token.length > 8192 || body.refresh_token.length > 8192) {
      return NextResponse.json({ error: "Invalid session payload." }, { status: 400 });
    }
    const verify = await fetch(cfg.url + "/auth/v1/user", {
      headers: { apikey: cfg.key, Authorization: "Bearer " + body.access_token },
      cache: "no-store",
    });
    const user = await verify.json().catch(() => null) as { id?: string } | null;
    if (!verify.ok || !user?.id) return NextResponse.json({ error: "Invalid authentication session." }, { status: 401 });

    // Validate the refresh token too and store the rotated pair, never an unverified mix.
    const refreshed = await fetch(cfg.url + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: cfg.key },
      body: JSON.stringify({ refresh_token: body.refresh_token }),
      cache: "no-store",
    });
    const rotated = await refreshed.json().catch(() => null) as {
      access_token?: string; refresh_token?: string; expires_in?: number; user?: { id?: string };
    } | null;
    if (!refreshed.ok || !rotated?.access_token || !rotated.refresh_token || rotated.user?.id !== user.id) {
      return NextResponse.json({ error: "Invalid authentication session." }, { status: 401 });
    }
    await setSession(rotated.access_token, rotated.refresh_token, rotated.expires_in || body.expires_in || 3600);
    return NextResponse.json({ user_id: user.id });
  } catch {
    return NextResponse.json({ error: "Could not establish session." }, { status: 500 });
  }
}

export async function GET() {
  const cfg = config();
  if (!cfg) return NextResponse.json({ error: "Authentication is not configured." }, { status: 503 });
  const jar = await cookies();
  let accessToken = jar.get("taxiya_access")?.value || "";
  const refreshToken = jar.get("taxiya_refresh")?.value || "";
  if (!accessToken && !refreshToken) return NextResponse.json({ authenticated: false }, { status: 401 });
  let verify = accessToken ? await fetch(cfg.url + "/auth/v1/user", {
    headers: { apikey: cfg.key, Authorization: "Bearer " + accessToken }, cache: "no-store",
  }) : null;
  if (!verify?.ok && refreshToken) {
    const refreshed = await fetch(cfg.url + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: cfg.key },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: "no-store",
    });
    const result = await refreshed.json().catch(() => null) as {
      access_token?: string; refresh_token?: string; expires_in?: number; user?: { id?: string };
    } | null;
    if (!refreshed.ok || !result?.access_token || !result.refresh_token || !result.user?.id) {
      const out = NextResponse.json({ authenticated: false }, { status: 401 });
      out.cookies.set("taxiya_access", "", { ...COOKIE_OPTIONS, maxAge: 0 });
      out.cookies.set("taxiya_refresh", "", { ...COOKIE_OPTIONS, maxAge: 0 });
      return out;
    }
    accessToken = result.access_token;
    await setSession(result.access_token, result.refresh_token, result.expires_in || 3600);
    verify = await fetch(cfg.url + "/auth/v1/user", {
      headers: { apikey: cfg.key, Authorization: "Bearer " + accessToken }, cache: "no-store",
    });
  }
  if (!verify?.ok) return NextResponse.json({ authenticated: false }, { status: 401 });
  const user = await verify.json() as { id?: string };
  if (!user.id) return NextResponse.json({ authenticated: false }, { status: 401 });
  return NextResponse.json({ authenticated: true, user_id: user.id });
}

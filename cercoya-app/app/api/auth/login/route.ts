import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ACCESS_COOKIE = "taxiya_access";
const REFRESH_COOKIE = "taxiya_refresh";
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase server configuration is missing");
  return { url, key };
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Cross-origin request rejected" }, { status: 403 });
  }
  try {
    const { url, key } = config();
    const body = await request.json() as { email?: string; password?: string };
    if (!body.email || !body.password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
    }
    const upstream = await fetch(url + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: key },
      body: JSON.stringify({ email: body.email.trim(), password: body.password }),
      cache: "no-store",
    });
    const data = await upstream.json().catch(() => ({})) as {
      access_token?: string; refresh_token?: string; expires_in?: number;
      user?: { id?: string }; msg?: string; message?: string; error_description?: string;
    };
    if (!upstream.ok || !data.access_token || !data.refresh_token || !data.user?.id) {
      return NextResponse.json({ error: data.msg || data.message || data.error_description || "Sign-in failed" }, { status: upstream.status || 401 });
    }
    const response = NextResponse.json({ ok: true, userId: data.user.id });
    response.cookies.set(ACCESS_COOKIE, data.access_token, { ...COOKIE_OPTIONS, maxAge: data.expires_in || 3600 });
    response.cookies.set(REFRESH_COOKIE, data.refresh_token, { ...COOKIE_OPTIONS, maxAge: 60 * 60 * 24 * 30 });
    return response;
  } catch {
    return NextResponse.json({ error: "Authentication service is not configured or unavailable" }, { status: 503 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ACCESS_COOKIE, "", { ...COOKIE_OPTIONS, maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { ...COOKIE_OPTIONS, maxAge: 0 });
  return response;
}

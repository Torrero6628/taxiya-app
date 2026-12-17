import { NextResponse } from "next/server";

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
    const body = await request.json() as { email?: string; password?: string };
    const email = body.email?.trim();
    if (!email || !body.password || body.password.length > 1024) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }
    const response = await fetch(cfg.url + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: cfg.key },
      body: JSON.stringify({ email, password: body.password }),
      cache: "no-store",
    });
    const result = await response.json() as {
      access_token?: string; refresh_token?: string; expires_in?: number;
      user?: { id?: string }; msg?: string; message?: string; error_description?: string;
    };
    if (!response.ok || !result.access_token || !result.refresh_token || !result.user?.id) {
      return NextResponse.json({ error: result.msg || result.message || result.error_description || "Could not sign in." }, { status: response.status || 401 });
    }
    const out = NextResponse.json({ user_id: result.user.id, expires_in: result.expires_in || 3600 });
    out.cookies.set("taxiya_access", result.access_token, { ...COOKIE_OPTIONS, maxAge: Math.min(result.expires_in || 3600, 3600) });
    out.cookies.set("taxiya_refresh", result.refresh_token, { ...COOKIE_OPTIONS, maxAge: 60 * 60 * 24 * 30 });
    return out;
  } catch {
    return NextResponse.json({ error: "Could not complete sign in." }, { status: 500 });
  }
}

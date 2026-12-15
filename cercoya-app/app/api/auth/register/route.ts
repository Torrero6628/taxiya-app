import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Cross-origin request rejected" }, { status: 403 });
  }
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || request.nextUrl.origin;
  if (!supabaseUrl || !anonKey) {
    return NextResponse.json({ error: "Authentication service is not configured" }, { status: 503 });
  }

  try {
    const input = await request.json() as { email?: string; password?: string; data?: Record<string, unknown> };
    if (!input.email || !input.password || input.password.length < 8) {
      return NextResponse.json({ error: "Valid email and password are required" }, { status: 400 });
    }
    const signup = await fetch(supabaseUrl + "/auth/v1/signup?redirect_to=" + encodeURIComponent(appUrl + "/auth/callback"), {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: anonKey },
      body: JSON.stringify({
        email: input.email.trim(),
        password: input.password,
        data: input.data || {},
        gotrue_meta_security: {},
      }),
      cache: "no-store",
    });
    const data = await signup.json().catch(() => ({})) as {
      access_token?: string; refresh_token?: string; expires_in?: number;
      user?: { id?: string }; msg?: string; message?: string; error_description?: string;
    };
    if (!signup.ok || !data.user?.id) {
      return NextResponse.json({ error: data.msg || data.message || data.error_description || "Registration failed" }, { status: signup.status || 400 });
    }

    const response = NextResponse.json({ ok: true, confirmationRequired: !data.access_token, userId: data.user.id });
    if (data.access_token && data.refresh_token) {
      response.cookies.set("taxiya_access", data.access_token, { ...COOKIE_OPTIONS, maxAge: data.expires_in || 3600 });
      response.cookies.set("taxiya_refresh", data.refresh_token, { ...COOKIE_OPTIONS, maxAge: 60 * 60 * 24 * 30 });
    }
    return response;
  } catch {
    return NextResponse.json({ error: "Registration service is unavailable" }, { status: 503 });
  }
}

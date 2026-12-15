import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  const code = request.nextUrl.searchParams.get("code");

  if (code) {
    return NextResponse.redirect(new URL("/auth/confirmation-error?reason=unsupported_code_flow", origin));
  }
  if (!tokenHash || !type) {
    return NextResponse.redirect(new URL("/auth/confirmation-error?reason=missing_confirmation", origin));
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    return NextResponse.redirect(new URL("/auth/confirmation-error?reason=configuration", origin));
  }

  try {
    const verify = await fetch(supabaseUrl + "/auth/v1/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: anonKey },
      body: JSON.stringify({ token_hash: tokenHash, type }),
      cache: "no-store",
    });
    const data = await verify.json().catch(() => ({})) as {
      access_token?: string; refresh_token?: string; expires_in?: number;
      user?: { id?: string };
    };
    if (!verify.ok || !data.access_token || !data.refresh_token || !data.user?.id) {
      return NextResponse.redirect(new URL("/auth/confirmation-error?reason=invalid_or_expired_link", origin));
    }

    const response = NextResponse.redirect(new URL("/account?confirmed=1", origin));
    response.cookies.set("taxiya_access", data.access_token, { ...COOKIE_OPTIONS, maxAge: data.expires_in || 3600 });
    response.cookies.set("taxiya_refresh", data.refresh_token, { ...COOKIE_OPTIONS, maxAge: 60 * 60 * 24 * 30 });
    return response;
  } catch {
    return NextResponse.redirect(new URL("/auth/confirmation-error?reason=verification_unavailable", origin));
  }
}

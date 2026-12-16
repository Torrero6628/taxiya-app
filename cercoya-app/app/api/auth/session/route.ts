import { NextResponse } from "next/server";

function cookie(request: Request, name: string) {
  const part = (request.headers.get("cookie") || "").split(";").map((v) => v.trim()).find((v) => v.startsWith(name + "="));
  if (!part) return "";
  try {
    return decodeURIComponent(part.slice(name.length + 1));
  } catch {
    return "";
  }
}

const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});

export async function GET(request: Request) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !anon) return NextResponse.json({ authenticated: false }, { status: 503 });

  let access = cookie(request, "taxiya_access");
  const refresh = cookie(request, "taxiya_refresh");
  if (!access && !refresh) return NextResponse.json({ authenticated: false }, { status: 401 });

  const verify = (token: string) => fetch(base + "/auth/v1/user", {
    headers: { apikey: anon, Authorization: "Bearer " + token }, cache: "no-store",
  });
  let auth = access ? await verify(access) : null;
  type RefreshedSession = { access_token?: string; refresh_token?: string; expires_in?: number };
  let refreshed: RefreshedSession | null = null;

  if ((!auth || !auth.ok) && refresh) {
    const response = await fetch(base + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: { apikey: anon, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
      cache: "no-store",
    });
    if (response.ok) {
      refreshed = await response.json() as RefreshedSession;
      access = refreshed?.access_token || "";
      if (access) auth = await verify(access);
    }
  }

  if (!auth?.ok || !access) return NextResponse.json({ authenticated: false }, { status: 401 });
  const user = await auth.json() as { id?: string; email?: string };
  if (!user.id) return NextResponse.json({ authenticated: false }, { status: 401 });

  const result = NextResponse.json({ authenticated: true, user_id: user.id, email: user.email || "" }, {
    headers: { "Cache-Control": "no-store, private" },
  });
  if (refreshed?.access_token) {
    result.cookies.set("taxiya_access", refreshed.access_token, cookieOptions(refreshed.expires_in || 3600));
    if (refreshed.refresh_token) result.cookies.set("taxiya_refresh", refreshed.refresh_token, cookieOptions(60 * 60 * 24 * 30));
  }
  return result;
}

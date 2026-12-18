import { NextResponse } from "next/server";

const allowedTableMethods: Record<string, readonly string[]> = {
  profiles: ["GET", "PATCH"],
  vehicles: ["GET"],
  trips: ["GET"],
  trip_ratings: ["GET", "POST"],
  trip_payments: ["GET"],
  passenger_saved_places: ["GET", "POST", "DELETE"],
  support_requests: ["GET", "POST", "PATCH"],
};

const allowedDriverRpcs = new Set([
  "get_my_trip_offers",
  "update_my_vehicle_location",
  "update_driver_trip_location",
  "set_vehicle_availability",
  "accept_trip_request",
  "decline_trip_offer",
  "update_driver_trip_status",
  "complete_driver_trip",
]);

function isAllowedOperation(path: string, method: string) {
  if (path === "auth/v1/user") return method === "GET";
  if (!path.startsWith("rest/v1/")) return false;

  const resourcePath = path.slice("rest/v1/".length);
  const segments = resourcePath.split("/");
  if (segments[0] === "rpc") {
    return method === "POST" && segments.length === 2 && allowedDriverRpcs.has(segments[1]);
  }
  if (segments.length !== 1) return false;
  return allowedTableMethods[segments[0]]?.includes(method) ?? false;
}

function readCookie(request: Request, name: string) {
  const value = request.headers.get("cookie") || "";
  const part = value.split(";").map((item) => item.trim()).find((item) => item.startsWith(name + "="));
  if (!part) return "";
  try {
    return decodeURIComponent(part.slice(name.length + 1));
  } catch {
    return "";
  }
}

function cookieOptions(maxAge: number) {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge };
}

async function handler(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const joined = path.join("/");
  const method = request.method.toUpperCase();
  if (!isAllowedOperation(joined, method)) {
    return NextResponse.json({ error: "Unsupported API operation." }, { status: 404 });
  }

  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !anon) return NextResponse.json({ error: "Server authentication is not configured." }, { status: 503 });

  let access = readCookie(request, "taxiya_access");
  const refresh = readCookie(request, "taxiya_refresh");
  if (!access && !refresh) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  type RefreshedSession = { access_token: string; refresh_token?: string; expires_in?: number };
  let refreshed: RefreshedSession | null = null;
  const verify = async (token: string) => fetch(base + "/auth/v1/user", {
    headers: { apikey: anon, Authorization: "Bearer " + token }, cache: "no-store",
  });
  let auth = access ? await verify(access) : null;
  if ((!auth || !auth.ok) && refresh) {
    const response = await fetch(base + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST", headers: { apikey: anon, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }), cache: "no-store",
    });
    if (response.ok) {
      const data = await response.json() as RefreshedSession;
      if (data?.access_token) {
        refreshed = data;
        access = data.access_token;
        auth = await verify(access);
      }
    }
  }
  if (!auth?.ok || !access) return NextResponse.json({ error: "Your session is invalid." }, { status: 401 });

  const target = new URL(base + "/" + joined);
  const incoming = new URL(request.url);
  target.search = incoming.search;
  const headers = new Headers();
  headers.set("apikey", anon);
  headers.set("Authorization", "Bearer " + access);
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  for (const name of ["prefer", "accept"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (!["GET", "HEAD"].includes(method)) {
    const origin = request.headers.get("origin");
    const requestOrigin = new URL(request.url).origin;
    if (!origin || origin !== requestOrigin) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  }
  const body = method === "GET" || method === "HEAD" ? undefined : await request.arrayBuffer();
  const upstream = await fetch(target, { method, headers, body, cache: "no-store" });
  const responseHeaders = new Headers();
  for (const name of ["content-type", "content-range", "range", "location"]) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  const response = new NextResponse(upstream.body, { status: upstream.status, headers: responseHeaders });
  if (refreshed?.access_token) {
    response.cookies.set("taxiya_access", refreshed.access_token, cookieOptions(refreshed.expires_in || 3600));
    if (refreshed.refresh_token) response.cookies.set("taxiya_refresh", refreshed.refresh_token, cookieOptions(60 * 60 * 24 * 30));
  }
  return response;
}

export const GET = handler;
export const POST = handler;
export const PATCH = handler;
export const DELETE = handler;

import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const COOKIE_OPTIONS = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
}

type AuthenticatedClient = { url: string; key: string; access: string; user: { id: string; email?: string } };

async function authenticatedClient(): Promise<AuthenticatedClient | null> {
  const cfg = config();
  if (!cfg) return null;
  const jar = await cookies();
  let access = jar.get("taxiya_access")?.value || "";
  const refresh = jar.get("taxiya_refresh")?.value || "";
  if (!access && !refresh) return null;
  let userResponse = access ? await fetch(cfg.url + "/auth/v1/user", { headers: { apikey: cfg.key, Authorization: "Bearer " + access }, cache: "no-store" }) : null;
  if (!userResponse?.ok && refresh) {
    const response = await fetch(cfg.url + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST", headers: { "Content-Type": "application/json", apikey: cfg.key },
      body: JSON.stringify({ refresh_token: refresh }), cache: "no-store",
    });
    const data = await response.json().catch(() => null) as { access_token?: string; refresh_token?: string; expires_in?: number; user?: { id?: string } } | null;
    if (!response.ok || !data?.access_token || !data.refresh_token || !data.user?.id) return null;
    access = data.access_token;
    jar.set("taxiya_access", access, { ...COOKIE_OPTIONS, maxAge: Math.min(data.expires_in || 3600, 3600) });
    jar.set("taxiya_refresh", data.refresh_token, { ...COOKIE_OPTIONS, maxAge: 60 * 60 * 24 * 30 });
    userResponse = await fetch(cfg.url + "/auth/v1/user", { headers: { apikey: cfg.key, Authorization: "Bearer " + access }, cache: "no-store" });
  }
  if (!userResponse?.ok) return null;
  const user = await userResponse.json().catch(() => null) as { id?: string; email?: string } | null;
  if (!user?.id) return null;
  const userId: string = user.id;
  return { ...cfg, access, user: { ...user, id: userId } };
}

async function requirePassenger(client: { url: string; key: string; access: string; user: { id: string } }) {
  const response = await fetch(client.url + "/rest/v1/profiles?select=role&id=eq." + encodeURIComponent(client.user.id) + "&limit=1", {
    headers: { apikey: client.key, Authorization: "Bearer " + client.access }, cache: "no-store",
  });
  if (!response.ok) return false;
  const rows = await response.json().catch(() => []);
  return Array.isArray(rows) && rows[0]?.role === "passenger";
}

function unauthorized() { return NextResponse.json({ error: "Authentication required." }, { status: 401 }); }

export async function GET(request: Request) {
  const client = await authenticatedClient();
  if (!client) return unauthorized();
  const headers = { apikey: client.key, Authorization: "Bearer " + client.access };
  const profileUrl = client.url + "/rest/v1/profiles?select=id,role,full_name,phone,city,stripe_customer_id,stripe_default_payment_method_id,stripe_card_setup_at&id=eq." + encodeURIComponent(client.user.id) + "&limit=1";
  const profileResponse = await fetch(profileUrl, { headers, cache: "no-store" });
  if (!profileResponse.ok) return NextResponse.json({ error: "Could not load profile." }, { status: 502 });
  const profiles = await profileResponse.json();
  if (!Array.isArray(profiles) || !profiles[0]) return NextResponse.json({ error: "Profile not found." }, { status: 404 });
  let places = [];
  if (profiles[0].role === "passenger") {
    const placesResponse = await fetch(client.url + "/rest/v1/passenger_saved_places?select=id,label,address,created_at&order=created_at.desc", { headers, cache: "no-store" });
    if (placesResponse.ok) places = await placesResponse.json();
    else if (placesResponse.status !== 404) return NextResponse.json({ error: "Could not load saved places." }, { status: 502 });
  }
  return NextResponse.json({ profile: profiles[0], email: client.user.email || "", places });
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const client = await authenticatedClient();
  if (!client) return unauthorized();
  const body = await request.json().catch(() => null) as { full_name?: string; phone?: string | null; city?: string } | null;
  const full_name = body?.full_name?.trim() || "";
  const phone = body?.phone?.trim() || "";
  const city = body?.city?.trim() || "";
  if (full_name.length < 2 || full_name.length > 100 || phone.length > 30 || !city || city.length > 100) return NextResponse.json({ error: "Invalid profile details." }, { status: 400 });
  const response = await fetch(client.url + "/rest/v1/profiles?id=eq." + encodeURIComponent(client.user.id), {
    method: "PATCH", headers: { apikey: client.key, Authorization: "Bearer " + client.access, "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({ full_name, phone: phone || null, city }), cache: "no-store",
  });
  const rows = await response.json().catch(() => []);
  if (!response.ok || !Array.isArray(rows) || !rows[0]) return NextResponse.json({ error: "Could not update profile." }, { status: 502 });
  return NextResponse.json({ profile: rows[0] });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const client = await authenticatedClient();
  if (!client) return unauthorized();
  if (!(await requirePassenger(client))) return NextResponse.json({ error: "Passenger account required." }, { status: 403 });
  const body = await request.json().catch(() => null) as { label?: string; address?: string } | null;
  const label = body?.label?.trim() || "";
  const address = body?.address?.trim() || "";
  if (!label || label.length > 40 || !address || address.length > 250) return NextResponse.json({ error: "Invalid saved place." }, { status: 400 });
  const response = await fetch(client.url + "/rest/v1/passenger_saved_places", {
    method: "POST", headers: { apikey: client.key, Authorization: "Bearer " + client.access, "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({ label, address }), cache: "no-store",
  });
  const rows = await response.json().catch(() => []);
  if (!response.ok || !Array.isArray(rows) || !rows[0]) return NextResponse.json({ error: "Could not save place." }, { status: 502 });
  return NextResponse.json({ place: rows[0] }, { status: 201 });
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const client = await authenticatedClient();
  if (!client) return unauthorized();
  if (!(await requirePassenger(client))) return NextResponse.json({ error: "Passenger account required." }, { status: 403 });
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return NextResponse.json({ error: "Invalid place id." }, { status: 400 });
  const response = await fetch(client.url + "/rest/v1/passenger_saved_places?id=eq." + encodeURIComponent(id), {
    method: "DELETE", headers: { apikey: client.key, Authorization: "Bearer " + client.access }, cache: "no-store",
  });
  if (!response.ok) return NextResponse.json({ error: "Could not delete place." }, { status: 502 });
  return NextResponse.json({ deleted: true });
}

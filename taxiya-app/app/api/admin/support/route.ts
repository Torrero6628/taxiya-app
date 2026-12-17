import { NextResponse } from "next/server";
import { cookies } from "next/headers";

type SupportStatus = "pending" | "in_review" | "resolved" | "closed";
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
}
async function adminSession() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return null;
  const jar = await cookies();
  const access = jar.get("taxiya_access")?.value || "";
  const refresh = jar.get("taxiya_refresh")?.value || "";
  if (!access && !refresh) return null;
  let auth = access ? await fetch(url + "/auth/v1/user", { headers: { apikey: anon, Authorization: "Bearer " + access }, cache: "no-store" }) : null;
  if (!auth?.ok && refresh) {
    const renewed = await fetch(url + "/auth/v1/token?grant_type=refresh_token", { method: "POST", headers: { apikey: anon, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: refresh }), cache: "no-store" });
    const data = await renewed.json().catch(() => null) as { access_token?: string; refresh_token?: string; expires_in?: number } | null;
    if (!renewed.ok || !data?.access_token || !data.refresh_token) return null;
    jar.set("taxiya_access", data.access_token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: Math.min(data.expires_in || 3600, 3600) });
    jar.set("taxiya_refresh", data.refresh_token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 2592000 });
    auth = await fetch(url + "/auth/v1/user", { headers: { apikey: anon, Authorization: "Bearer " + data.access_token }, cache: "no-store" });
  }
  if (!auth?.ok) return null;
  const user = await auth.json().catch(() => null) as { id?: string } | null;
  if (!user?.id) return null;
  const profile = await fetch(url + "/rest/v1/profiles?select=is_admin&id=eq." + encodeURIComponent(user.id) + "&limit=1", { headers: { apikey: service, Authorization: "Bearer " + service }, cache: "no-store" });
  if (!profile.ok) return null;
  const rows = await profile.json().catch(() => []);
  if (!Array.isArray(rows) || rows[0]?.is_admin !== true) return null;
  return { url, service };
}
export async function GET() {
  const session = await adminSession();
  if (!session) return fail("Administrator authentication required.", 401);
  const response = await fetch(session.url + "/rest/v1/support_requests?select=id,sender_id,sender_role,category,subject,message,status,admin_response,created_at&order=created_at.desc&limit=200", {
    headers: { apikey: session.service, Authorization: "Bearer " + session.service }, cache: "no-store",
  });
  if (!response.ok) return fail("Could not load support requests.", 502);
  const rows = await response.json().catch(() => null);
  if (!Array.isArray(rows)) return fail("Invalid support response.", 502);
  return NextResponse.json({ requests: rows }, { headers: { "Cache-Control": "no-store" } });
}
export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return fail("Invalid request origin.", 403);
  const session = await adminSession();
  if (!session) return fail("Administrator authentication required.", 401);
  const body = await request.json().catch(() => null) as { id?: string; admin_response?: string | null; status?: string } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  const responseText = typeof body?.admin_response === "string" ? body.admin_response.trim() : "";
  const status = body?.status;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) || responseText.length > 4000 || !["pending","in_review","resolved","closed"].includes(status || "")) {
    return fail("Invalid support update.", 400);
  }
  const update = await fetch(session.url + "/rest/v1/support_requests?id=eq." + encodeURIComponent(id), {
    method: "PATCH",
    headers: { apikey: session.service, Authorization: "Bearer " + session.service, "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({ admin_response: responseText || null, status: status as SupportStatus }),
    cache: "no-store",
  });
  if (!update.ok) return fail("Could not save support response.", 502);
  const rows = await update.json().catch(() => []);
  if (!Array.isArray(rows) || rows.length === 0) return fail("Support request not found.", 404);
  return NextResponse.json({ updated: true, request: rows[0] });
}

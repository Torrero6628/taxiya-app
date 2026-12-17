import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { pushLanguage } from "@/lib/push";

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

// The app sends its Firebase token after the user signs in. One token belongs to one user: when a phone is
// used by someone else, the token moves to the newly signed-in account. On sign-out the app deletes the token.
export async function POST(request: Request) {
  const limited = rateLimit(request, "push-register", 20, 10 * 60_000);
  if (limited) return limited;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !anonKey || !serviceKey) return fail("Notifications are not configured.", 503);

  const authorization = request.headers.get("authorization") || "";
  const jwt = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!jwt) return fail("Authentication required.", 401);
  const userResponse = await fetch(supabaseUrl + "/auth/v1/user", { headers: { apikey: anonKey, Authorization: "Bearer " + jwt }, cache: "no-store" });
  if (!userResponse.ok) return fail("Invalid session.", 401);
  const user = await userResponse.json() as { id?: string };
  if (!user.id) return fail("Invalid session.", 401);

  let body: { token?: string; platform?: string; action?: string; language?: string };
  try { body = await request.json(); } catch { return fail("Invalid request.", 400); }
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (token.length < 20 || token.length > 4096) return fail("Invalid token.", 400);
  const headers = { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" };

  if (body.action === "unregister") {
    const removed = await fetch(supabaseUrl + "/rest/v1/device_push_tokens?token=eq." + encodeURIComponent(token) + "&user_id=eq." + user.id, { method: "DELETE", headers, cache: "no-store" });
    return removed.ok ? NextResponse.json({ ok: true }) : fail("Could not remove the token.", 502);
  }

  if (body.platform !== "android" && body.platform !== "ios") return fail("Invalid platform.", 400);
  // An account that asked to be deleted must not get new devices attached.
  const deleting = await fetch(supabaseUrl + "/rest/v1/account_deletion_requests?select=id&user_id=eq." + user.id + "&status=in.(pending,completed)&limit=1", { headers, cache: "no-store" });
  if (!deleting.ok) return fail("Could not check the account.", 502);
  if ((await deleting.json() as unknown[]).length > 0) return fail("This account is being deleted.", 409);
  const saved = await fetch(supabaseUrl + "/rest/v1/device_push_tokens?on_conflict=token", {
    method: "POST", headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ user_id: user.id, token, platform: body.platform, language: pushLanguage(body.language), last_seen_at: new Date().toISOString() }), cache: "no-store",
  });
  if (!saved.ok) return fail("Could not save the token.", 502);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

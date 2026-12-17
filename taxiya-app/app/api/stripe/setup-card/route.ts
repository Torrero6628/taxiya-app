import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const stripeApi = "https://api.stripe.com/v1";
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });

export async function POST(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (!supabaseUrl || !anonKey || !serviceKey || !stripeKey || !appUrl) return fail("Card setup is not configured.", 503);
  if (!stripeKey.startsWith("sk_test_")) return fail("Passenger card setup is available only with a Stripe test key.", 503);
  if (request.headers.get("origin") !== new URL(request.url).origin) return fail("Invalid request origin.", 403);

  try {
    const jar = await cookies();
    let token = jar.get("taxiya_access")?.value || "";
    const refreshToken = jar.get("taxiya_refresh")?.value || "";
    let auth = token ? await fetch(supabaseUrl + "/auth/v1/user", { headers: { apikey: anonKey, Authorization: "Bearer " + token }, cache: "no-store" }) : null;
    if (!auth?.ok && refreshToken) {
      const refreshed = await fetch(supabaseUrl + "/auth/v1/token?grant_type=refresh_token", { method:"POST", headers:{"Content-Type":"application/json",apikey:anonKey}, body:JSON.stringify({refresh_token:refreshToken}), cache:"no-store" });
      const data = await refreshed.json().catch(() => null) as {access_token?:string;refresh_token?:string;expires_in?:number} | null;
      if (refreshed.ok && data?.access_token && data.refresh_token) {
        token = data.access_token;
        const options = { httpOnly:true, secure:process.env.NODE_ENV === "production", sameSite:"lax" as const, path:"/" };
        jar.set("taxiya_access", token, {...options,maxAge:Math.min(data.expires_in || 3600,3600)});
        jar.set("taxiya_refresh", data.refresh_token, {...options,maxAge:60*60*24*30});
        auth = await fetch(supabaseUrl + "/auth/v1/user", { headers:{apikey:anonKey,Authorization:"Bearer "+token}, cache:"no-store" });
      }
    }
    if (!auth?.ok || !token) return fail("Authentication required.", 401);
    if (!auth.ok) return fail("Your session is invalid.", 401);
    const user = await auth.json() as { id?: string; email?: string; email_confirmed_at?: string | null };
    if (!user.id || !user.email || !user.email_confirmed_at) return fail("Confirm your email address before adding a payment card.", 403);

    const profileResponse = await fetch(supabaseUrl + "/rest/v1/profiles?select=id,role,stripe_customer_id,stripe_default_payment_method_id&id=eq." + encodeURIComponent(user.id), {
      headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }, cache: "no-store",
    });
    if (!profileResponse.ok) return fail("Could not load your profile.", 502);
    const profiles = await profileResponse.json() as Array<{ id: string; role: string; stripe_customer_id: string | null; stripe_default_payment_method_id: string | null }>;
    const profile = profiles[0];
    if (!profile || profile.role !== "passenger") return fail("Only passenger accounts can add a passenger payment card.", 403);
    if (profile.stripe_default_payment_method_id) return NextResponse.json({ card_ready: true });

    let customerId = profile.stripe_customer_id;
    if (!customerId) {
      const customerResponse = await fetch(stripeApi + "/customers", {
        method: "POST",
        headers: { Authorization: "Bearer " + stripeKey, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": "taxiya-customer-" + user.id },
        body: new URLSearchParams({ email: user.email, "metadata[taxiya_passenger_id]": user.id }), cache: "no-store",
      });
      const customer = await customerResponse.json() as { id?: string; error?: { message?: string } };
      if (!customerResponse.ok || !customer.id) return fail(customer.error?.message || "Stripe could not create your payment profile.", 502);
      customerId = customer.id;
      const save = await fetch(supabaseUrl + "/rest/v1/profiles?id=eq." + encodeURIComponent(user.id) + "&stripe_customer_id=is.null", {
        method: "PATCH",
        headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify({ stripe_customer_id: customerId }), cache: "no-store",
      });
      if (!save.ok) return fail("Could not save your payment profile.", 502);
      const saved = await save.json() as Array<{ stripe_customer_id: string }>;
      if (!saved.length) {
        const check = await fetch(supabaseUrl + "/rest/v1/profiles?select=stripe_customer_id&id=eq." + encodeURIComponent(user.id), { headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }, cache: "no-store" });
        const rows = await check.json() as Array<{ stripe_customer_id: string | null }>;
        if (!rows[0]?.stripe_customer_id) return fail("Could not confirm your payment profile.", 409);
        customerId = rows[0].stripe_customer_id;
      }
    }

    const form = new URLSearchParams({
      mode: "setup",
      customer: customerId,
      "payment_method_types[0]": "card",
      "setup_intent_data[usage]": "off_session",
      "setup_intent_data[metadata][taxiya_passenger_id]": user.id,
      success_url: appUrl + "/account?card=ready",
      cancel_url: appUrl + "/account?card=cancelled",
    });
    const checkoutResponse = await fetch(stripeApi + "/checkout/sessions", {
      method: "POST",
      headers: { Authorization: "Bearer " + stripeKey, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": "taxiya-card-setup-" + user.id + "-" + Math.floor(Date.now() / 60000) },
      body: form, cache: "no-store",
    });
    const checkout = await checkoutResponse.json() as { url?: string; error?: { message?: string } };
    if (!checkoutResponse.ok || !checkout.url) return fail(checkout.error?.message || "Could not open secure card setup.", 502);
    return NextResponse.json({ url: checkout.url });
  } catch {
    return fail("Could not start secure card setup.", 500);
  }
}

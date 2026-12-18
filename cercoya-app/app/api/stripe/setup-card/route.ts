import { NextResponse } from "next/server";

const stripeApi = "https://api.stripe.com/v1";
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });

function hasSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return fail("Cross-origin card setup is not allowed.", 403);
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (!supabaseUrl || !anonKey || !serviceKey || !stripeKey || !appUrl) return fail("Card setup is not configured.", 503);
  if (!stripeKey.startsWith("sk_test_")) return fail("Passenger card setup is available only with a Stripe test key.", 503);
  const cookieHeader = request.headers.get("cookie") || "";
  const accessCookie = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith("taxiya_access="));
  let token = "";
  try {
    token = accessCookie ? decodeURIComponent(accessCookie.slice("taxiya_access=".length)) : "";
  } catch {
    return fail("Authentication required.", 401);
  }
  if (!token) return fail("Authentication required.", 401);

  try {
    const auth = await fetch(supabaseUrl + "/auth/v1/user", { headers: { apikey: anonKey, Authorization: "Bearer " + token }, cache: "no-store" });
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

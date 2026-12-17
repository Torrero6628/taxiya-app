import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const stripeApi = "https://api.stripe.com/v1";

export async function GET(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const stripeKey = process.env.STRIPE_SECRET_KEY;

  if (!supabaseUrl || !anonKey || !serviceKey || !stripeKey) {
    return NextResponse.json({ error: "Payout status is not configured." }, { status: 503 });
  }

  
  const jar = await cookies();
  let accessToken = jar.get("taxiya_access")?.value || "";
  const refreshToken = jar.get("taxiya_refresh")?.value || "";
  let authResponse = accessToken ? await fetch(supabaseUrl + "/auth/v1/user", { headers: { apikey: anonKey, Authorization: "Bearer " + accessToken }, cache: "no-store" }) : null;
  if (!authResponse?.ok && refreshToken) {
    const refreshed = await fetch(supabaseUrl + "/auth/v1/token?grant_type=refresh_token", { method:"POST", headers:{"Content-Type":"application/json",apikey:anonKey}, body:JSON.stringify({refresh_token:refreshToken}), cache:"no-store" });
    const data = await refreshed.json().catch(() => null) as {access_token?:string;refresh_token?:string;expires_in?:number} | null;
    if (refreshed.ok && data?.access_token && data.refresh_token) {
      accessToken = data.access_token;
      const options = { httpOnly:true, secure:process.env.NODE_ENV === "production", sameSite:"lax" as const, path:"/" };
      jar.set("taxiya_access", accessToken, {...options,maxAge:Math.min(data.expires_in || 3600,3600)});
      jar.set("taxiya_refresh", data.refresh_token, {...options,maxAge:60*60*24*30});
      authResponse = await fetch(supabaseUrl + "/auth/v1/user", { headers:{apikey:anonKey,Authorization:"Bearer "+accessToken}, cache:"no-store" });
    }
  }
  if (!accessToken || !authResponse?.ok) return NextResponse.json({ error: "Authentication required." }, { status: 401 });


  try {
    // Session was validated from the HttpOnly cookie above.
    const authUser = await authResponse.json() as { id?: string };
    if (!authUser.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const profileResponse = await fetch(
      supabaseUrl + "/rest/v1/profiles?select=role,stripe_account_id&id=eq." + encodeURIComponent(authUser.id),
      { headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }, cache: "no-store" },
    );
    if (!profileResponse.ok) return NextResponse.json({ error: "Could not verify driver profile." }, { status: 502 });
    const profiles = await profileResponse.json() as Array<{ role: string; stripe_account_id: string | null }>;
    const profile = profiles[0];
    if (!profile || profile.role !== "driver") return NextResponse.json({ error: "Driver account required." }, { status: 403 });
    if (!profile.stripe_account_id) {
      return NextResponse.json({ payouts_enabled: false, details_submitted: false, transfers_active: false });
    }

    const accountResponse = await fetch(stripeApi + "/accounts/" + encodeURIComponent(profile.stripe_account_id), {
      headers: { Authorization: "Bearer " + stripeKey },
      cache: "no-store",
    });
    const account = await accountResponse.json() as {
      payouts_enabled?: boolean;
      details_submitted?: boolean;
      capabilities?: { transfers?: string };
      error?: { message?: string };
    };
    if (!accountResponse.ok) {
      return NextResponse.json({ error: account.error?.message || "Could not verify Stripe payout account." }, { status: 502 });
    }

    return NextResponse.json({
      payouts_enabled: account.payouts_enabled === true,
      details_submitted: account.details_submitted === true,
      transfers_active: account.capabilities?.transfers === "active",
    });
  } catch {
    return NextResponse.json({ error: "Could not load payout status." }, { status: 500 });
  }
}

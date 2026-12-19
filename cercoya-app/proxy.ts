import { NextResponse } from "next/server";

const WEBHOOK_PATHS = new Set([
  "/api/stripe/webhook",
  "/api/taximeter/webhook",
]);

const DISABLED_ACCOUNT_PAGES = new Set([
  "/login",
  "/register",
  "/beta-access",
]);

export function proxy(request: Request) {
  const url = new URL(request.url);
  const path = url.pathname;
  const supabaseAuthConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const previewEnvironment = process.env.VERCEL_ENV === "preview";
  const accountPreviewEnabled = Boolean(
    previewEnvironment &&
    process.env.TAXIYA_ACCOUNT_PREVIEW_ENABLED === "true" &&
    supabaseAuthConfigured
  );
  const stripeTestConfigured = Boolean(
    accountPreviewEnabled &&
    process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")
  );

  // Keep the sign-in and registration pages reachable even when Supabase
  // is not configured. The pages themselves show a clear configuration error
  // instead of silently redirecting visitors back to the homepage.
  if (DISABLED_ACCOUNT_PAGES.has(path)) {
    if (path === "/beta-access") {
      return NextResponse.redirect(new URL("/", request.url));
    }
    if (path === "/login" || path === "/register") {
      return NextResponse.next();
    }
  }

  // Card setup remains preview-only and requires a Stripe test secret.
  // The route independently validates the Supabase user and passenger role.
  if (path === "/api/stripe/setup-card" && request.method === "POST" && stripeTestConfigured) {
    return NextResponse.next();
  }

  // Stripe is not connected yet (owner rule): its routes stay closed outside the preview card test above.
  if (path.startsWith("/api/stripe/") && !WEBHOOK_PATHS.has(path)) {
    return NextResponse.json(
      { error: "Card payments are not enabled. Pay the driver in the car." },
      { status: 423, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Owner decision 19.12.2026: app APIs are open. Every route checks the signed-in user and role itself.
  // Emergency switch: set TAXIYA_API_LOCKED=true in Vercel to disable all app APIs again (webhooks stay open).
  const apiLocked = process.env.TAXIYA_API_LOCKED === "true";
  if (apiLocked && path.startsWith("/api/") && !WEBHOOK_PATHS.has(path)) {
    if (path === "/api/health" && request.method === "GET") {
      return NextResponse.next();
    }

    return NextResponse.json(
      { error: "TAXIYA is currently in private preview. This interactive feature is disabled." },
      {
        status: 423,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

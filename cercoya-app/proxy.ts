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
  const previewEnvironment = process.env.VERCEL_ENV === "preview";
  const accountPreviewEnabled = Boolean(
    previewEnvironment &&
    process.env.TAXIYA_ACCOUNT_PREVIEW_ENABLED === "true" &&
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const stripeTestConfigured = Boolean(
    accountPreviewEnabled &&
    process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")
  );

  // Account pages are available only when Supabase Auth is configured.
  // This does not enable ride booking or any other interactive API.
  if (DISABLED_ACCOUNT_PAGES.has(path)) {
    if ((path === "/login" || path === "/register") && accountPreviewEnabled) {
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL("/", request.url));
  }

  // The passenger card-setup endpoint is the only interactive API exposed
  // in preview, and only when a Stripe test secret is configured. The route
  // independently validates the Supabase user and passenger role.
  if (path === "/api/stripe/setup-card" && request.method === "POST" && stripeTestConfigured) {
    return NextResponse.next();
  }

  // Keep external payment/device callbacks reachable, but disable all other
  // app APIs so preview visitors cannot book trips or trigger live operations.
  if (path.startsWith("/api/") && !WEBHOOK_PATHS.has(path)) {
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

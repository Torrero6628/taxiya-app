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

  // Admin tools are available only in the explicitly enabled private preview.
  // Refund actions are additionally restricted to Stripe test mode.
  const adminPreviewEnabled = Boolean(
    accountPreviewEnabled &&
    process.env.TAXIYA_ADMIN_EMAILS?.trim()
  );
  const adminPreviewPaths = new Set([
    "/api/admin/driver-verification",
    "/api/admin/taximeter-devices",
    "/api/admin/support",
  ]);
  if (adminPreviewEnabled && adminPreviewPaths.has(path)) {
    return NextResponse.next();
  }
  if (
    path === "/api/admin/refunds" &&
    adminPreviewEnabled &&
    process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")
  ) {
    return NextResponse.next();
  }

  // Authentication endpoints must remain reachable in private preview.
  const authSessionPaths = new Set([
    "/api/auth/login",
    "/api/auth/session",
    "/api/auth/logout",
    "/api/auth/register",
  ]);
  if (accountPreviewEnabled && authSessionPaths.has(path) && ["GET", "POST"].includes(request.method)) {
    return NextResponse.next();
  }

  // Authenticated product APIs are available only in the explicitly enabled private preview.
  // Each route still performs its own user/role/ownership validation.
  const privatePreviewApiPaths = new Set([
    "/api/account",
    "/api/driver",
    "/api/driver/documents",
    "/api/trips",
    "/api/trips/book",
    "/api/trips/cancel",
    "/api/support",
    "/api/stripe/checkout",
    "/api/stripe/connect",
    "/api/stripe/connect/status",
    "/api/vehicles/nearby",
  ]);
  if (accountPreviewEnabled && privatePreviewApiPaths.has(path)) {
    return NextResponse.next();
  }

  // Card setup remains preview-only and requires a Stripe test secret.
  // The route independently validates the Supabase user and passenger role.
  if (path === "/api/stripe/setup-card" && request.method === "POST" && stripeTestConfigured) {
    return NextResponse.next();
  }

  // Keep external callbacks reachable, but disable all other app APIs
  // so public visitors cannot book trips or trigger live operations.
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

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

  // Passenger sign-in and registration use Supabase Auth directly.
  // Allow these pages in production only when the public Supabase client
  // configuration exists. This does not enable trip booking or app APIs.
  if (DISABLED_ACCOUNT_PAGES.has(path)) {
    if (path === "/beta-access") {
      return NextResponse.redirect(new URL("/", request.url));
    }
    if ((path === "/login" || path === "/register") && supabaseAuthConfigured) {
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL("/", request.url));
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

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

  // Preview pages are viewable, but account creation and sign-in stay unavailable.
  if (DISABLED_ACCOUNT_PAGES.has(path)) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // Keep external payment/device callbacks reachable, but disable app APIs
  // so visitors cannot register, sign in, book trips, or trigger payments.
  if (path.startsWith("/api/") && !WEBHOOK_PATHS.has(path)) {
    if (path === "/api/health" && request.method === "GET") {
      return NextResponse.next();
    }

    return NextResponse.json(
      { error: "TAXIYA is currently in private preview. Interactive features are disabled." },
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

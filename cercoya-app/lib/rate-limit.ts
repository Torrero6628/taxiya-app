// Best-effort request limiter for API routes.
// State lives in the memory of one server instance, so it slows down abuse but is not a hard guarantee.
// Hard limits belong in the database (see the support_requests trigger).
import { NextResponse } from "next/server";

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
let lastSweep = 0;

function clientKey(request: Request) {
  const forwarded = (request.headers.get("x-forwarded-for") || "").split(",")[0]?.trim() || "unknown-ip";
  const token = (request.headers.get("authorization") || "").slice(-24);
  return forwarded + "|" + token;
}

export function rateLimit(request: Request, name: string, limit: number, windowMs: number) {
  const now = Date.now();
  if (now - lastSweep > 60_000) {
    lastSweep = now;
    for (const [key, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(key);
  }
  const key = name + "|" + clientKey(request);
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  bucket.count += 1;
  if (bucket.count <= limit) return null;
  const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  return NextResponse.json(
    { error: "Too many requests. Please wait a moment and try again." },
    { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } },
  );
}

export function resetRateLimitsForTests() {
  buckets.clear();
}

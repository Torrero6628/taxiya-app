export async function resolve(specifier, context, nextResolve) {
  if (specifier === "next/server") {
    return nextResolve(new URL("./next-server-shim.mjs", import.meta.url).href, context);
  }
  if (specifier === "@/lib/service-policy") {
    return nextResolve(new URL("../lib/service-policy.ts", import.meta.url).href, context);
  }
  if (specifier === "@/lib/spanish-coverage") {
    return nextResolve(new URL("../lib/spanish-coverage.ts", import.meta.url).href, context);
  }
  if (specifier === "@/lib/vehicle-authorization") {
    return nextResolve(new URL("../lib/vehicle-authorization.ts", import.meta.url).href, context);
  }
  if (specifier === "@/lib/trip-access") {
    return nextResolve(new URL("../lib/trip-access.ts", import.meta.url).href, context);
  }
  if (specifier === "@/lib/ride-requests" || specifier === "./spanish-coverage") {
    return nextResolve(new URL("../lib/" + specifier.split("/").pop() + ".ts", import.meta.url).href, context);
  }
  if (specifier === "@/lib/rate-limit") {
    return nextResolve(new URL("../lib/rate-limit.ts", import.meta.url).href, context);
  }
  if (specifier === "@/lib/push") {
    return nextResolve(new URL("../lib/push.ts", import.meta.url).href, context);
  }
  if (specifier === "@/lib/driver-earnings") {
    return nextResolve(new URL("../lib/driver-earnings.ts", import.meta.url).href, context);
  }
  if (specifier === "@/lib/brand") {
    return nextResolve(new URL("../lib/brand.ts", import.meta.url).href, context);
  }
  if (specifier === "@/lib/languages") {
    return nextResolve(new URL("../lib/languages.ts", import.meta.url).href, context);
  }
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.endsWith(".ts") && !/\.[a-z]+$/.test(specifier)) {
    return nextResolve(new URL(specifier + ".ts", context.parentURL).href, context);
  }
  return nextResolve(specifier, context);
}

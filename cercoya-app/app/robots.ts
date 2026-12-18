import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Search engines may index the public pages only; private areas and the API stay out.
export default function robots(): MetadataRoute.Robots {
  const production = process.env.VERCEL_ENV === undefined || process.env.VERCEL_ENV === "production";
  if (!production) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin", "/account", "/driver", "/trips", "/support", "/reset-password", "/forgot-password", "/beta-access"],
    }],
    sitemap: SITE_URL + "/sitemap.xml",
    host: SITE_URL,
  };
}

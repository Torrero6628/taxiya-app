import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "TAXIYA — Taxi oficial en España",
    short_name: "TAXIYA",
    description: "Pide un taxi oficial y conecta con taxistas en España.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary",
    background_color: "#FFFBF2",
    theme_color: "#E2001A",
    lang: "es",
    prefer_related_applications: false,
    categories: ["travel", "navigation"],
    shortcuts: [
      { name: "Mi cuenta", short_name: "Cuenta", url: "/account", icons: [{ src: "/taxiya-icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Panel del conductor", short_name: "Conductor", url: "/driver", icons: [{ src: "/taxiya-icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Mis viajes", short_name: "Viajes", url: "/trips", icons: [{ src: "/taxiya-icon-192.png", sizes: "192x192", type: "image/png" }] },
    ],
    icons: [
      { src: "/taxiya-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/taxiya-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/taxiya-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

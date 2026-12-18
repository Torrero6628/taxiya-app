import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import ServiceWorkerRegister from "./components/ServiceWorkerRegister";
import SessionRefresh from "./components/SessionRefresh";
import LegalFooter from "./components/LegalFooter";
import NativePushRegistration from "./components/NativePushRegistration";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  applicationName: "TAXIYA-APP",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "TAXIYA" },
  icons: {
    icon: [
      { url: "/taxiya-icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/taxiya-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  title: "TAXIYA-APP | Taxi y VTC en España",
  description: "TAXIYA-APP: taxi y VTC en España.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#AA151B",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="TAXIYA" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossOrigin="anonymous" />
      </head>
      <body className="min-h-full flex flex-col">
        <ServiceWorkerRegister />
        <SessionRefresh />
        <NativePushRegistration />
        {children}
        <LegalFooter />
      </body>
    </html>
  );
}

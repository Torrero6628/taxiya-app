import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import ServiceWorkerRegister from "./components/ServiceWorkerRegister";
import SessionRefresh from "./components/SessionRefresh";
import LegalFooter from "./components/LegalFooter";
import NativePushRegistration from "./components/NativePushRegistration";
import RecoveryRedirect from "./components/RecoveryRedirect";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { SITE_URL } from "@/lib/site";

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
  metadataBase: new URL(SITE_URL),
  title: { default: "TAXIYA | Pide taxi o VTC en España · Costa Blanca", template: "%s | TAXIYA" },
  description: "Pide un taxi o VTC con conductores verificados. Pagas al conductor en el coche, con tarjeta o en efectivo. Costa Blanca: l'Alfàs del Pi, Albir, Benidorm, Altea. App en español, inglés, ruso, francés, alemán, italiano y chino.",
  keywords: ["taxi", "VTC", "pedir taxi", "taxi Albir", "taxi l'Alfàs del Pi", "taxi Benidorm", "taxi Altea", "taxi Costa Blanca", "taxi Alicante", "app taxi España", "TAXIYA"],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "TAXIYA",
    locale: "es_ES",
    title: "TAXIYA · Taxi y VTC en España",
    description: "Conductores verificados. Pago al conductor con tarjeta o efectivo. 7 idiomas.",
    images: [{ url: "/taxiya-icon-512.png", width: 512, height: 512, alt: "TAXIYA" }],
  },
  twitter: { card: "summary", title: "TAXIYA · Taxi y VTC en España", description: "Pide taxi o VTC con conductores verificados.", images: ["/taxiya-icon-512.png"] },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false },
};

const ORGANIZATION_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "TaxiService",
  name: "TAXIYA",
  url: SITE_URL,
  logo: SITE_URL + "/taxiya-icon-512.png",
  description: "Plataforma para pedir taxi y VTC con conductores verificados en España.",
  areaServed: [{ "@type": "Country", name: "España" }, { "@type": "AdministrativeArea", name: "Costa Blanca, Alicante" }],
  availableLanguage: ["es", "en", "ru", "fr", "de", "it", "zh"],
  provider: { "@type": "Organization", name: "TAXIYA", url: SITE_URL },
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
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION_JSON_LD) }} />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossOrigin="anonymous" />
      </head>
      <body className="min-h-full flex flex-col">
        <ServiceWorkerRegister />
        <SessionRefresh />
        <NativePushRegistration />
        <RecoveryRedirect />
        <Analytics />
        {children}
        <LegalFooter />
      </body>
    </html>
  );
}

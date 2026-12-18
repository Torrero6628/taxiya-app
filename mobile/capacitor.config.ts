import type { CapacitorConfig } from "@capacitor/cli";

// The app shell opens the live TAXIYA site. Change the address only here (or with TAXIYA_APP_URL).
// Never put keys in this file: it is public in GitHub.
const appUrl = process.env.TAXIYA_APP_URL || "https://taxiya.es";
// TAXIYA_DEMO=1 builds the offline demo: the guided simulation is bundled inside the app, no website is opened.
const isDemo = process.env.TAXIYA_DEMO === "1";

const config: CapacitorConfig = {
  appId: isDemo ? "es.taxiya.demo" : "es.taxiya.app",
  appName: isDemo ? "TAXIYA Demo" : "TAXIYA",
  webDir: "www",
  server: isDemo
    ? { androidScheme: "https" }
    : {
        url: appUrl,
        cleartext: false,
        allowNavigation: ["taxiya.es", "*.taxiya.es", "*.supabase.co", "checkout.stripe.com", "*.stripe.com"],
      },
  android: { allowMixedContent: false },
  ios: { contentInset: "always" },
  plugins: {
    SplashScreen: { launchShowDuration: 800, backgroundColor: "#AA151B" },
    StatusBar: { backgroundColor: "#AA151B", style: "DARK" },
  },
};

export default config;

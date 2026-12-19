import type { CapacitorConfig } from "@capacitor/cli";

// The app shell starts on its own small page (www/index.html), which checks the connection and then opens
// the live site https://taxiya.es inside the app. Loading the site directly as server.url made Android show
// "This page couldn't load" on some phones, so the site is now opened by navigation instead.
// Never put keys in this file: it is public in GitHub.

const config: CapacitorConfig = {
  appId: "es.taxiya.app",
  appName: "TAXIYA",
  webDir: "www",
  server: {
    androidScheme: "https",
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

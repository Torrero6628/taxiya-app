import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "es.taxiya.app",
  appName: "TAXIYA",
  webDir: "www",
  server: {
    url: "https://taxiya.es",
    cleartext: false,
    errorPath: "index.html",
    allowNavigation: ["taxiya.es", "www.taxiya.es"],
  },
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: "automatic",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: "#AA151B",
      showSpinner: false,
    },
    StatusBar: {
      backgroundColor: "#AA151B",
      style: "LIGHT",
    },
  },
};

export default config;

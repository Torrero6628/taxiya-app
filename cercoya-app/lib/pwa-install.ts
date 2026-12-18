export type InstallPlatform = "ios" | "android" | "desktop";

export function detectInstallPlatform(userAgent: string, platform = "", maxTouchPoints = 0): InstallPlatform {
  if (/iphone|ipad|ipod/i.test(userAgent) || (platform === "MacIntel" && maxTouchPoints > 1)) return "ios";
  if (/android/i.test(userAgent)) return "android";
  return "desktop";
}

export function isInstalledWebApp(standaloneMedia: boolean, iosStandalone?: boolean): boolean {
  return standaloneMedia || iosStandalone === true;
}

// The system prompt applies only to the current device and is single-use.
export function canUseInstallPrompt(current: InstallPlatform, requested: InstallPlatform, hasPrompt: boolean): boolean {
  return hasPrompt && current === requested && current !== "ios";
}

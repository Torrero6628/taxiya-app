"use client";

export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

// Chrome offers installation once, soon after the first page loads. Keep the offer so that
// any later page (driver panel, profile) can still open the real install window.
let saved: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => { event.preventDefault(); saved = event as InstallPromptEvent; notify(); });
  window.addEventListener("appinstalled", () => { installed = true; saved = null; notify(); });
}

export const subscribeInstall = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const wasInstalled = () => installed;
/** The offer can be shown only once, even after it is dismissed. */
export function takeInstallPrompt() { const event = saved; saved = null; return event; }

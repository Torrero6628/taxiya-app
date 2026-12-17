"use client";

import { useEffect } from "react";
import { getTaxiyaSession } from "@/lib/taxiya-session";

type PushPlugin = {
  checkPermissions: () => Promise<{ receive: string }>;
  requestPermissions: () => Promise<{ receive: string }>;
  register: () => Promise<void>;
  addListener: (event: string, handler: (payload: { value?: string }) => void) => Promise<unknown>;
};
type CapacitorGlobal = { isNativePlatform?: () => boolean; getPlatform?: () => string; Plugins?: { PushNotifications?: PushPlugin } };

// Runs only inside the TAXIYA Android/iPhone app. In a normal browser it does nothing.
export default function NativePushRegistration() {
  useEffect(() => {
    const capacitor = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
    const push = capacitor?.Plugins?.PushNotifications;
    if (!capacitor?.isNativePlatform?.() || !push) return;
    const platform = capacitor.getPlatform?.() === "ios" ? "ios" : "android";
    let cancelled = false;

    void (async () => {
      const session = await getTaxiyaSession();
      if (!session || cancelled) return;
      await push.addListener("registration", (payload) => {
        const token = payload.value;
        if (!token) return;
        void fetch("/api/push/register", {
          method: "POST",
          headers: { Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
          body: JSON.stringify({ token, platform }),
        }).catch(() => undefined);
      });
      let permission = await push.checkPermissions();
      if (permission.receive === "prompt") permission = await push.requestPermissions();
      if (permission.receive === "granted" && !cancelled) await push.register();
    })().catch(() => undefined);

    return () => { cancelled = true; };
  }, []);
  return null;
}

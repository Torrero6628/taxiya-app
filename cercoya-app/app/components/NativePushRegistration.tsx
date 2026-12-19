"use client";

import { useEffect } from "react";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import { getNativeMessaging, sharedPushState, syncPushRegistration } from "@/lib/native-push";

// Runs only inside the TAXIYA Android/iPhone app; in a normal browser it does nothing.
// It follows the signed-in user: register on sign-in, drop the token on sign-out, refresh on token or language change.
export default function NativePushRegistration() {
  useEffect(() => {
    const native = getNativeMessaging();
    if (!native) return;
    let cancelled = false;
    let running = false;
    let rerun = false;

    const sync = async () => {
      if (running) { rerun = true; return; }
      running = true;
      try {
        do {
          rerun = false;
          const session = await getTaxiyaSession();
          if (cancelled) return;
          const language = window.localStorage.getItem("taxiya_language") || "es";
          await syncPushRegistration({
            plugin: native.plugin, platform: native.platform, language, state: sharedPushState,
            session: session ? { access_token: session.access_token, user_id: session.user_id } : null,
          });
        } while (rerun && !cancelled);
      } catch { /* try again on the next trigger */ } finally { running = false; }
    };

    void sync();
    const onTrigger = () => { void sync(); };
    window.addEventListener("storage", onTrigger);
    window.addEventListener("focus", onTrigger);
    window.addEventListener("taxiya-language-change", onTrigger);
    document.addEventListener("visibilitychange", onTrigger);
    const timer = window.setInterval(onTrigger, 60_000);
    let tokenListener: { remove: () => Promise<void> } | null = null;
    try {
      // Some phones or builds have no push service: addListener can then throw at once instead of rejecting.
      void Promise.resolve(native.plugin.addListener("tokenReceived", onTrigger)).then((handle) => {
        if (cancelled) void handle?.remove?.(); else tokenListener = handle;
      }).catch(() => undefined);
    } catch { /* no push on this phone: the page keeps working */ }

    return () => {
      cancelled = true;
      window.removeEventListener("storage", onTrigger);
      window.removeEventListener("focus", onTrigger);
      window.removeEventListener("taxiya-language-change", onTrigger);
      document.removeEventListener("visibilitychange", onTrigger);
      window.clearInterval(timer);
      if (tokenListener) void Promise.resolve(tokenListener.remove?.()).catch(() => undefined);
    };
  }, []);
  return null;
}

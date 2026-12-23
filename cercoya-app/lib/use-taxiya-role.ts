"use client";

import { useSyncExternalStore } from "react";

export type TaxiyaRole = "guest" | "passenger" | "driver";

/** Reads the role from the signed-in session. Only for choosing the interface: the database checks real permissions. */
export function roleFromSession(raw: string | null): TaxiyaRole {
  if (!raw) return "guest";
  try {
    const token = String((JSON.parse(raw) as { access_token?: string }).access_token || "");
    if (!token) return "guest";
    const part = token.split(".")[1];
    if (!part) return "passenger";
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="))) as { user_metadata?: { role?: string } };
    return claims.user_metadata?.role === "driver" ? "driver" : "passenger";
  } catch {
    return "passenger";
  }
}

const subscribe = (callback: () => void) => {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
};
const snapshot = (): TaxiyaRole => {
  try { return roleFromSession(window.localStorage.getItem("taxiya_session")); } catch { return "guest"; }
};
const serverSnapshot = (): TaxiyaRole => "guest";

export function useTaxiyaRole(): TaxiyaRole {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

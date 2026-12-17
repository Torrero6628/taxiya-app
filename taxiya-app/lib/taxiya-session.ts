export type TaxiyaSession = {
  access_token: string;
  user_id: string;
};

let sessionInFlight: Promise<TaxiyaSession | null> | null = null;

export async function getTaxiyaSession(): Promise<TaxiyaSession | null> {
  if (typeof window === "undefined") return null;
  if (sessionInFlight) return sessionInFlight;
  sessionInFlight = (async () => {
    try {
      const response = await fetch("/api/auth/session", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) return null;
      const result = await response.json() as {
        authenticated?: boolean;
        access_token?: string;
        user_id?: string;
      };
      if (!result.authenticated || !result.access_token || !result.user_id) return null;
      return { access_token: result.access_token, user_id: result.user_id };
    } catch {
      return null;
    }
  })();
  try {
    return await sessionInFlight;
  } finally {
    sessionInFlight = null;
  }
}

export async function signOutTaxiya(): Promise<void> {
  if (typeof window === "undefined") return;
  await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin", cache: "no-store" }).catch(() => undefined);
}

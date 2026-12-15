export type TaxiyaSession = {
  access_token: string;
  user_id: string;
  email?: string;
};

let sessionRequest: Promise<TaxiyaSession | null> | null = null;

export async function getTaxiyaSession(): Promise<TaxiyaSession | null> {
  if (typeof window === "undefined") return null;
  if (sessionRequest) return sessionRequest;
  sessionRequest = (async () => {
    try {
      const response = await fetch("/api/auth/session", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        window.localStorage.removeItem("taxiya_session");
        return null;
      }
      const result = await response.json() as { authenticated?: boolean; user_id?: string; email?: string };
      if (!result.authenticated || !result.user_id) return null;
      // Access and refresh tokens intentionally remain in HttpOnly cookies.
      return { access_token: "cookie-session", user_id: result.user_id, email: result.email || "" };
    } catch {
      return null;
    }
  })();
  try { return await sessionRequest; }
  finally { sessionRequest = null; }
}

// Push registration lifecycle for the TAXIYA Android/iPhone app (Firebase Messaging via Capacitor).
// Pure logic with the plugin and fetch passed in, so it can be tested without a phone.

export type MessagingPlugin = {
  checkPermissions: () => Promise<{ receive: string }>;
  requestPermissions: () => Promise<{ receive: string }>;
  getToken: () => Promise<{ token: string }>;
  deleteToken: () => Promise<void>;
  addListener: (event: string, handler: (payload: { token?: string }) => void) => Promise<{ remove: () => Promise<void> }>;
};

export type PushSession = { access_token: string; user_id: string };
export type PushState = { userId: string | null; token: string | null; language: string | null };

export const emptyPushState = (): PushState => ({ userId: null, token: null, language: null });

type SyncOptions = {
  plugin: MessagingPlugin;
  platform: "android" | "ios";
  session: PushSession | null;
  language: string;
  state: PushState;
  fetchFn?: typeof fetch;
};

export async function syncPushRegistration({ plugin, platform, session, language, state, fetchFn = fetch }: SyncOptions): Promise<void> {
  if (!session) {
    // Signed out (or session expired): make this phone stop receiving the previous account's messages.
    if (state.userId || state.token) {
      await plugin.deleteToken().catch(() => undefined);
      Object.assign(state, emptyPushState());
    }
    return;
  }

  if (state.userId && state.userId !== session.user_id) {
    // Another account signed in on the same phone without a clean sign-out: drop the old token first.
    await plugin.deleteToken().catch(() => undefined);
    Object.assign(state, emptyPushState());
  }

  let permission = await plugin.checkPermissions();
  if (permission.receive === "prompt" || permission.receive === "prompt-with-rationale") permission = await plugin.requestPermissions();
  if (permission.receive !== "granted") return;

  const { token } = await plugin.getToken();
  if (!token) return;
  if (state.userId === session.user_id && state.token === token && state.language === language) return;

  const response = await fetchFn("/api/push/register", {
    method: "POST",
    headers: { Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
    body: JSON.stringify({ token, platform, language }),
  });
  if (response.ok) Object.assign(state, { userId: session.user_id, token, language });
}

// Called by the sign-out button before the session is cleared: tell the server, then invalidate the token.
export async function unregisterPushOnSignOut(plugin: MessagingPlugin, accessToken: string, state: PushState, fetchFn: typeof fetch = fetch): Promise<void> {
  try {
    const { token } = await plugin.getToken();
    if (token) {
      await fetchFn("/api/push/register", {
        method: "POST",
        headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
        body: JSON.stringify({ token, action: "unregister" }),
      }).catch(() => undefined);
    }
  } catch { /* no token yet */ }
  await plugin.deleteToken().catch(() => undefined);
  Object.assign(state, emptyPushState());
}

type CapacitorGlobal = { isNativePlatform?: () => boolean; getPlatform?: () => string; isPluginAvailable?: (name: string) => boolean; Plugins?: { FirebaseMessaging?: MessagingPlugin } };

export function getNativeMessaging(): { plugin: MessagingPlugin; platform: "android" | "ios" } | null {
  if (typeof window === "undefined") return null;
  // Never throw: a push problem must not break the page inside the app.
  try {
    const capacitor = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
    if (!capacitor?.isNativePlatform?.()) return null;
    if (capacitor.isPluginAvailable && !capacitor.isPluginAvailable("FirebaseMessaging")) return null;
    const plugin = capacitor.Plugins?.FirebaseMessaging;
    if (!plugin) return null;
    return { plugin, platform: capacitor.getPlatform?.() === "ios" ? "ios" : "android" };
  } catch {
    return null;
  }
}

// One state per app run, shared by the registration component and the sign-out button.
export const sharedPushState: PushState = emptyPushState();

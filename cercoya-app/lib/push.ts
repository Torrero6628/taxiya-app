import { createSign } from "node:crypto";

export const PUSH_MESSAGES: Record<string, { title: string; body: string }> = {
  driver_assigned: { title: "Conductor asignado", body: "Tu conductor ha aceptado el viaje." },
  driver_arriving: { title: "Tu conductor está llegando", body: "Prepárate en el punto de recogida." },
  trip_completed: { title: "Viaje completado", body: "Valora el viaje con 1 a 5 estrellas." },
  trip_cancelled_by_passenger: { title: "Viaje cancelado", body: "El pasajero ha cancelado el viaje." },
  trip_cancelled: { title: "Viaje cancelado", body: "El viaje ha sido cancelado." },
};

type ServiceAccount = { client_email: string; private_key: string; project_id: string };

export function readServiceAccount(): ServiceAccount | null {
  const raw = process.env.FCM_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ServiceAccount;
    return parsed.client_email && parsed.private_key && parsed.project_id ? parsed : null;
  } catch { return null; }
}

function base64url(input: Buffer | string) {
  return Buffer.from(input).toString("base64url");
}

export async function getFcmAccessToken(account: ServiceAccount): Promise<string | null> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64url(JSON.stringify({
    iss: account.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3300,
  }));
  const signature = createSign("RSA-SHA256").update(header + "." + claim).sign(account.private_key).toString("base64url");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: header + "." + claim + "." + signature }),
    cache: "no-store",
  });
  if (!response.ok) return null;
  return ((await response.json()) as { access_token?: string }).access_token || null;
}

export type SendResult = "sent" | "invalid_token" | "failed";

export async function sendFcm(projectId: string, accessToken: string, token: string, kind: string, tripId: string | null): Promise<SendResult> {
  const message = PUSH_MESSAGES[kind];
  if (!message) return "failed";
  const response = await fetch("https://fcm.googleapis.com/v1/projects/" + projectId + "/messages:send", {
    method: "POST", headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { token, notification: message, data: { kind, trip_id: tripId || "" }, android: { priority: "HIGH" } } }),
    cache: "no-store",
  });
  if (response.ok) return "sent";
  if (response.status === 404 || response.status === 400) {
    const detail = await response.text().catch(() => "");
    if (detail.includes("UNREGISTERED") || detail.includes("INVALID_ARGUMENT")) return "invalid_token";
  }
  return "failed";
}

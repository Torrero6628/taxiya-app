import { createSign } from "node:crypto";
import { type TaxiyaLanguage, isTaxiyaLanguage } from "./languages";

export type PushLanguage = TaxiyaLanguage;
export type PushKind = "new_offer" | "driver_assigned" | "driver_arriving" | "trip_completed" | "trip_cancelled";

// Lock-screen safe: no addresses, names or prices.
export const PUSH_MESSAGES: Record<PushKind, Record<PushLanguage, { title: string; body: string }>> = {
  new_offer: {
    es: { title: "Nueva solicitud de viaje", body: "Ábrela y acéptala antes de que caduque." },
    en: { title: "New ride request", body: "Open it and accept before it expires." },
    ru: { title: "Новый заказ", body: "Откройте и примите, пока он не истёк." },
    fr: { title: "Nouvelle course", body: "Ouvrez et acceptez avant l'expiration." }, de: {"title":"Neue Fahrtanfrage","body":"Öffne sie und nimm sie an, bevor sie abläuft."}, it: {"title":"Nuova richiesta di corsa","body":"Aprila e accettala prima che scada."}, zh: {"title":"新订单","body":"请在过期前打开并接单。"}, nl: { title: "Nieuwe ritaanvraag", body: "Open en accepteer voordat hij verloopt." }, no: { title: "Ny turforespørsel", body: "Åpne og godta før den utløper." },
  },
  driver_assigned: {
    es: { title: "Conductor asignado", body: "Tu conductor ha aceptado el viaje." },
    en: { title: "Driver assigned", body: "Your driver accepted the trip." },
    ru: { title: "Заказ принят водителем", body: "Открой TAXIYA, чтобы посмотреть поездку." },
    fr: { title: "Chauffeur assigné", body: "Votre chauffeur a accepté la course." }, de: {"title":"Fahrer zugewiesen","body":"Dein Fahrer hat die Fahrt angenommen."}, it: {"title":"Autista assegnato","body":"Il tuo autista ha accettato la corsa."}, zh: {"title":"司机已接单","body":"你的司机已接受行程。"}, nl: { title: "Chauffeur gevonden", body: "Je chauffeur heeft de rit geaccepteerd." }, no: { title: "Sjåfør funnet", body: "Sjåføren har godtatt turen." },
  },
  driver_arriving: {
    es: { title: "Tu conductor está llegando", body: "Prepárate en el punto de recogida." },
    en: { title: "Your driver is arriving", body: "Get ready at the pickup point." },
    ru: { title: "Водитель подъезжает", body: "Будьте готовы на точке посадки." },
    fr: { title: "Votre chauffeur arrive", body: "Soyez prêt au point de prise en charge." }, de: {"title":"Dein Fahrer kommt","body":"Mach dich am Abholpunkt bereit."}, it: {"title":"Il tuo autista sta arrivando","body":"Preparati al punto di partenza."}, zh: {"title":"司机即将到达","body":"请在上车点做好准备。"}, nl: { title: "Je chauffeur komt eraan", body: "Sta klaar op de ophaalplek." }, no: { title: "Sjåføren er på vei", body: "Gjør deg klar på hentestedet." },
  },
  trip_completed: {
    es: { title: "Viaje completado", body: "Valora el viaje con 1 a 5 estrellas." },
    en: { title: "Trip completed", body: "Rate the trip from 1 to 5 stars." },
    ru: { title: "Поездка завершена", body: "Оцените поездку от 1 до 5 звёзд." },
    fr: { title: "Course terminée", body: "Notez la course de 1 à 5 étoiles." }, de: {"title":"Fahrt beendet","body":"Bewerte die Fahrt mit 1 bis 5 Sternen."}, it: {"title":"Corsa completata","body":"Valuta la corsa da 1 a 5 stelle."}, zh: {"title":"行程已完成","body":"请为行程评 1 至 5 星。"}, nl: { title: "Rit voltooid", body: "Beoordeel de rit met 1 tot 5 sterren." }, no: { title: "Turen er fullført", body: "Vurder turen med 1 til 5 stjerner." },
  },
  trip_cancelled: {
    es: { title: "Viaje cancelado", body: "El viaje ha sido cancelado." },
    en: { title: "Trip cancelled", body: "The trip was cancelled." },
    ru: { title: "Поездка отменена", body: "Поездка была отменена." },
    fr: { title: "Course annulée", body: "La course a été annulée." }, de: {"title":"Fahrt storniert","body":"Die Fahrt wurde storniert."}, it: {"title":"Corsa annullata","body":"La corsa è stata annullata."}, zh: {"title":"行程已取消","body":"行程已被取消。"}, nl: { title: "Rit geannuleerd", body: "De rit is geannuleerd." }, no: { title: "Turen er avbestilt", body: "Turen ble avbestilt." },
  },
};

export function pushLanguage(value: unknown): PushLanguage {
  return isTaxiyaLanguage(value) ? value : "es";
}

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

// sent: delivered to Firebase. invalid_token: the device is gone, delete the token.
// rejected: Firebase refused this message permanently (bad payload, wrong sender); keep the token, do not retry.
// transient: try again later (network, quota, Firebase or auth outage).
export type SendResult = "sent" | "invalid_token" | "rejected" | "transient";

export function classifyFcmError(status: number, body: string): SendResult {
  let code = "";
  try {
    const parsed = JSON.parse(body) as { error?: { status?: string; details?: Array<{ errorCode?: string }> } };
    code = parsed.error?.details?.find((detail) => detail.errorCode)?.errorCode || "";
    if (!code && parsed.error?.status) code = parsed.error.status;
  } catch { /* not JSON */ }
  if (code === "UNREGISTERED") return "invalid_token";
  if (code === "INVALID_ARGUMENT" || code === "SENDER_ID_MISMATCH" || code === "THIRD_PARTY_AUTH_ERROR") return "rejected";
  if (status === 400 || status === 404) return "rejected";
  return "transient";
}

export async function sendFcm(
  projectId: string, accessToken: string, token: string, kind: PushKind, language: PushLanguage,
  data: { tripId: string | null; expiresAt: string | null },
): Promise<SendResult> {
  const message = PUSH_MESSAGES[kind]?.[language];
  if (!message) return "rejected";
  const secondsLeft = data.expiresAt ? Math.floor((new Date(data.expiresAt).getTime() - Date.now()) / 1000) : 900;
  if (secondsLeft <= 0) return "rejected";
  const ttl = Math.min(secondsLeft, 900);
  const response = await fetch("https://fcm.googleapis.com/v1/projects/" + projectId + "/messages:send", {
    method: "POST", headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        token, notification: message, data: { kind, trip_id: data.tripId || "" },
        android: { priority: "HIGH", ttl: ttl + "s" },
        apns: { headers: { "apns-priority": "10", "apns-expiration": String(Math.floor(Date.now() / 1000) + ttl) } },
      },
    }),
    cache: "no-store",
  }).catch(() => null);
  if (!response) return "transient";
  if (response.ok) return "sent";
  return classifyFcmError(response.status, await response.text().catch(() => ""));
}

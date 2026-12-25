import { launchProvinces, provinceMapPoints } from "./spanish-coverage";

/** Codes the database raises; anything else is shown as a general error. */
const CODES = ["PASSENGER_ONLY", "BAD_TIME", "TOO_SOON", "TOO_FAR", "TOO_MANY", "NOT_FOUND", "ALREADY_TAKEN", "NOT_ALLOWED", "BALANCE_REQUIRED", "SAME_HOUR", "TOO_EARLY", "BUSY", "PASSENGER_BUSY"];
export function databaseCode(message: unknown) {
  const text = String(message || "");
  return CODES.includes(text) ? text : "ERROR";
}

const text = (value: unknown, max: number) => typeof value === "string" && value.trim().length > 0 && value.trim().length <= max ? value.trim() : null;
export const validPoint = (lat: unknown, lng: unknown) => typeof lat === "number" && typeof lng === "number" && lat >= 27 && lat <= 44.5 && lng >= -18.5 && lng <= 5.5;

/** Checked fields of a new booking, or null when something is missing or the point is nowhere near the chosen province. */
export function bookingFields(body: Record<string, unknown>) {
  const pickup = text(body.pickup_address, 300), destination = text(body.destination_address, 300), province = text(body.pickup_province, 60);
  const lat = body.pickup_latitude, lng = body.pickup_longitude;
  if (!pickup || !destination || !province || !(launchProvinces as readonly string[]).includes(province) || !validPoint(lat, lng)) return null;
  if (typeof body.local_time !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(body.local_time)) return null;
  if (body.payment_method !== "in_car_card" && body.payment_method !== "in_car_cash") return null;
  const capital = provinceMapPoints.find((entry) => entry.name === province)?.point;
  if (capital && Math.hypot((capital[0] - (lat as number)) * 111, (capital[1] - (lng as number)) * 85) > 260) return null;
  return {
    p_local_time: body.local_time, p_pickup_address: pickup, p_destination_address: destination, p_province: province,
    p_latitude: lat, p_longitude: lng, p_precise: body.pickup_precise === true, p_payment_method: body.payment_method,
  };
}

/** Ready-made chat phrases travel as a code, so everybody reads them in their own language. */
export const QUICK_CODES = ["at_door", "two_minutes", "luggage", "wait_please", "arrived", "five_minutes", "traffic", "where_are_you", "ok"] as const;
export type QuickCode = typeof QUICK_CODES[number];
export const isQuickCode = (value: unknown): value is QuickCode => QUICK_CODES.includes(value as QuickCode);

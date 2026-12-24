import { allSpanishProvinces } from "./spanish-coverage";

export type FoundPlace = { address: string; province: string };
export type Point = { latitude: number; longitude: number };

const plain = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim()
  .replace(/^(provincia de|comunidad foral de|comunidad de|comunitat|region de|principado de) /, "");
// Names OpenStreetMap uses that differ from our list.
const ALSO: Record<string, string> = { "araba": "Álava", "vizcaya": "Bizkaia", "guipuzcoa": "Gipuzkoa", "islas baleares": "Illes Balears", "balears": "Illes Balears", "baleares": "Illes Balears", "la coruna": "A Coruña", "gerona": "Girona", "lerida": "Lleida", "orense": "Ourense", "castello": "Castellón", "alacant": "Alicante", "nafarroa": "Navarra", "principado de asturias": "Asturias" };

/** Our province name for an OpenStreetMap address ("Alacant / Alicante" -> "Alicante"); empty when unknown. */
export function provinceFromOsm(address: Record<string, string>): string {
  if (address.country_code && address.country_code.toLowerCase() !== "es") return "";
  for (const key of ["province", "county", "state_district", "state", "city"]) {
    for (const part of (address[key] || "").split("/")) {
      const name = plain(part);
      const hit = allSpanishProvinces.find((province) => plain(province) === name) || ALSO[name];
      if (hit) return hit;
    }
  }
  return "";
}

/** Street and town for a GPS point, so the passenger does not have to type them. Null when the map service does not answer. */
export async function placeAt(point: Point): Promise<FoundPlace | null> {
  try {
    const query = new URLSearchParams({ format: "jsonv2", lat: String(point.latitude), lon: String(point.longitude), zoom: "18" });
    const response = await fetch("https://nominatim.openstreetmap.org/reverse?" + query.toString(), { headers: { "Accept-Language": "es" }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const result = await response.json() as { name?: string; address?: Record<string, string> };
    const a = result.address || {};
    if (!a.country_code || a.country_code.toLowerCase() !== "es") return null;
    const street = [a.road || a.pedestrian || a.square || a.neighbourhood || "", a.house_number || ""].filter(Boolean).join(" ");
    const town = a.city || a.town || a.village || a.municipality || "";
    const address = [...new Set([result.name || "", street, town])].filter(Boolean).join(", ").slice(0, 300);
    return address ? { address, province: provinceFromOsm(a) } : null;
  } catch { return null; }
}

/** Map point for an address typed by hand. Null when it is not found. */
export async function pointFor(address: string, province: string): Promise<Point | null> {
  try {
    const query = new URLSearchParams({ format: "jsonv2", limit: "1", countrycodes: "es", q: [address, province, "España"].filter(Boolean).join(", ") });
    const response = await fetch("https://nominatim.openstreetmap.org/search?" + query.toString(), { headers: { "Accept-Language": "es" }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const rows = await response.json() as Array<{ lat: string; lon: string }>;
    return rows[0] ? { latitude: Number(rows[0].lat), longitude: Number(rows[0].lon) } : null;
  } catch { return null; }
}

export function kmBetween(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.latitude - a.latitude) * rad / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin((b.longitude - a.longitude) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

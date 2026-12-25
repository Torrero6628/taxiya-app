"use client";

// Leaflet ships with the app bundle instead of a CDN script, so the map still
// loads when a CDN is slow or blocked (mobile networks, in-app browsers).
type LeafletModule = typeof import("leaflet");

let loading: Promise<LeafletModule> | null = null;

export function loadLeaflet(): Promise<LeafletModule> {
  if (!loading) {
    loading = import("leaflet").then((mod) => {
      const L = ((mod as unknown as { default?: LeafletModule }).default || mod) as LeafletModule;
      (window as unknown as { L?: LeafletModule }).L = L;
      return L;
    });
  }
  return loading;
}

// Clean, modern street style with clear labels (CARTO Voyager, OpenStreetMap data).
// Can be overridden by NEXT_PUBLIC_MAP_TILE_URL / NEXT_PUBLIC_MAP_ATTRIBUTION.
export const TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";
export const TILE_ATTRIBUTION = process.env.NEXT_PUBLIC_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

export type LatLng = { latitude: number; longitude: number };

export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLng = ((b.longitude - a.longitude) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.latitude * Math.PI) / 180) * Math.cos((b.latitude * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function bearingDeg(a: LatLng, b: LatLng): number {
  const φ1 = (a.latitude * Math.PI) / 180, φ2 = (b.latitude * Math.PI) / 180;
  const Δλ = ((b.longitude - a.longitude) * Math.PI) / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

// Rough city ETA: straight line × 1.35 road factor at ~28 km/h average, minimum 1 minute.
export function etaMinutes(km: number): number {
  // Town streets for a short way, motorway for a long one: Benidorm to Alicante airport is about 45 minutes, not two hours.
  const road = km * 1.35;
  const speed = Math.min(75, 28 + Math.max(0, road - 5) * 2);
  return Math.max(1, Math.round((road / speed) * 60));
}

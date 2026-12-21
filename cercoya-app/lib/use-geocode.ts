"use client";

import { useEffect, useState } from "react";
import type { LatLng } from "./leaflet-loader";

const cache = new Map<string, LatLng | null>();

/** Finds map coordinates for a typed address (only used for drawing; never for billing or dispatch). */
export function useGeocode(address: string | null | undefined, known: LatLng | null): LatLng | null {
  const key = (address || "").trim();
  const [found, setFound] = useState<LatLng | null>(() => (key && cache.get(key)) || null);
  useEffect(() => {
    if (known || !key) return;
    if (cache.has(key)) { const hit = cache.get(key) || null; const id = window.setTimeout(() => setFound(hit), 0); return () => window.clearTimeout(id); }
    const controller = new AbortController();
    const q = new URLSearchParams({ format: "jsonv2", limit: "1", countrycodes: "es", q: key + ", España" });
    fetch("https://nominatim.openstreetmap.org/search?" + q.toString(), { headers: { "Accept-Language": "es" }, signal: controller.signal })
      .then((r) => (r.ok ? (r.json() as Promise<Array<{ lat: string; lon: string }>>) : []))
      .then((rows) => {
        const point = rows[0] ? { latitude: Number(rows[0].lat), longitude: Number(rows[0].lon) } : null;
        cache.set(key, point);
        setFound(point);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [key, known]);
  return known || found;
}

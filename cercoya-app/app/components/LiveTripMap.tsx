"use client";

import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { bearingDeg, distanceKm, etaMinutes, loadLeaflet, TILE_ATTRIBUTION, TILE_URL, type LatLng } from "@/lib/leaflet-loader";
import { type TaxiyaLanguage, pick } from "@/lib/use-taxiya-language";

type Props = {
  /** Live car position (passenger: from server; driver: own phone GPS). */
  car: (LatLng & { heading?: number | null }) | null;
  pickup?: LatLng | null;
  destination?: LatLng | null;
  /** Where the car is heading now. */
  phase: "to_pickup" | "to_destination";
  serviceType?: "taxi" | "vtc";
  updatedAt?: string | number | null;
  language: TaxiyaLanguage;
  viewer: "passenger" | "driver";
  className?: string;
};

const carSvg = (taxi: boolean) => `
<div style="width:54px;height:54px;display:grid;place-items:center;position:relative">
  <div style="position:absolute;inset:6px;border-radius:50%;background:rgba(255,204,0,.28)"></div>
  <div class="ty-car-rot" style="width:30px;height:48px;position:relative">
    <svg viewBox="0 0 40 64" width="30" height="48" style="filter:drop-shadow(0 4px 5px rgba(0,0,0,.45))">
      <rect x="4" y="3" width="32" height="58" rx="11" fill="${taxi ? "#FFFFFF" : "#1B1C22"}" stroke="#111" stroke-width="2"/>
      <path d="M9 17 Q20 11 31 17 L29 25 Q20 22 11 25 Z" fill="#2A3A4C"/>
      <path d="M11 46 Q20 49 29 46 L30 53 Q20 56 10 53 Z" fill="#2A3A4C"/>
      <rect x="18.5" y="4" width="3" height="56" fill="#E2001A" opacity="${taxi ? 1 : 0}"/>
      <rect x="13" y="30" width="14" height="7" rx="2" fill="#FFCC00" stroke="#111" stroke-width="1"/>
      <circle cx="10" cy="5.5" r="2.2" fill="#FFF3B0"/><circle cx="30" cy="5.5" r="2.2" fill="#FFF3B0"/>
    </svg>
  </div>
</div>`;

const pickupHtml = `<div style="width:46px;height:46px;position:relative;display:grid;place-items:center">
  <span class="ty-radar"></span><span class="ty-radar r2"></span>
  <div style="width:22px;height:22px;border-radius:50%;background:#E2001A;border:4px solid #FFCC00;box-shadow:0 4px 10px rgba(0,0,0,.4);position:relative"></div>
</div>`;
const destHtml = `<svg viewBox="0 0 40 52" width="34" height="44" style="filter:drop-shadow(0 4px 4px rgba(0,0,0,.35))"><path d="M20 2C10 2 3 9.5 3 19c0 12.5 17 31 17 31s17-18.5 17-31C37 9.5 30 2 20 2z" fill="#E2001A" stroke="#fff" stroke-width="3"/><rect x="13" y="12" width="14" height="13" rx="2" fill="#fff"/></svg>`;

export default function LiveTripMap({ car, pickup = null, destination = null, phase, serviceType = "taxi", updatedAt = null, language, viewer, className = "h-[340px]" }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const carMarker = useRef<Leaflet.Marker | null>(null);
  const pickupMarker = useRef<Leaflet.Marker | null>(null);
  const destMarker = useRef<Leaflet.Marker | null>(null);
  const line = useRef<Leaflet.Polyline | null>(null);
  const shown = useRef<LatLng | null>(null);
  const heading = useRef(0);
  const anim = useRef<number | null>(null);
  const fitted = useRef("");
  const [ready, setReady] = useState(false);
  const [follow, setFollow] = useState(true);
  const [now, setNow] = useState(() => Date.now());

  const target = phase === "to_pickup" ? pickup : destination;
  const km = car && target ? distanceKm(car, target) : null;
  const eta = km !== null ? etaMinutes(km) : null;
  const ageSec = updatedAt ? Math.max(0, Math.round((now - new Date(updatedAt).getTime()) / 1000)) : null;
  const stale = ageSec !== null && ageSec > 60;

  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, []);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    loadLeaflet().then((leaflet) => {
      if (cancelled || !el.current || map.current) return;
      L.current = leaflet;
      const start = car || pickup || destination || { latitude: 40.4168, longitude: -3.7038 };
      const m = leaflet.map(el.current, { zoomControl: false, zoomAnimation: false, attributionControl: true, scrollWheelZoom: false }).setView([start.latitude, start.longitude], 15);
      leaflet.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION, subdomains: "abcd" }).addTo(m);
      leaflet.control.zoom({ position: "bottomright" }).addTo(m);
      m.on("dragstart", () => setFollow(false));
      map.current = m;
      setReady(true);
    }).catch(() => undefined);
    return () => {
      cancelled = true;
      if (anim.current) cancelAnimationFrame(anim.current);
      map.current?.stop(); // a running animation on a removed map breaks the page
      map.current?.remove();
      map.current = null;
      carMarker.current = pickupMarker.current = destMarker.current = null;
      line.current = null;
      shown.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pickup / destination markers.
  useEffect(() => {
    const leaflet = L.current, m = map.current;
    if (!ready || !leaflet || !m) return;
    pickupMarker.current?.remove(); pickupMarker.current = null;
    destMarker.current?.remove(); destMarker.current = null;
    if (pickup) pickupMarker.current = leaflet.marker([pickup.latitude, pickup.longitude], { icon: leaflet.divIcon({ html: pickupHtml, className: "ty-marker", iconSize: [46, 46], iconAnchor: [23, 23] }), zIndexOffset: 500 }).addTo(m);
    if (destination) destMarker.current = leaflet.marker([destination.latitude, destination.longitude], { icon: leaflet.divIcon({ html: destHtml, className: "ty-marker", iconSize: [34, 44], iconAnchor: [17, 43] }), zIndexOffset: 400 }).addTo(m);
  }, [ready, pickup?.latitude, pickup?.longitude, destination?.latitude, destination?.longitude]); // eslint-disable-line react-hooks/exhaustive-deps

  // Car marker: glide smoothly to each new GPS fix and turn to face the direction of travel.
  useEffect(() => {
    const leaflet = L.current, m = map.current;
    if (!ready || !leaflet || !m || !car) return;
    const to: LatLng = { latitude: car.latitude, longitude: car.longitude };
    const from = shown.current;
    if (typeof car.heading === "number" && Number.isFinite(car.heading)) heading.current = car.heading;
    else if (from && distanceKm(from, to) > 0.008) heading.current = bearingDeg(from, to);

    if (!carMarker.current) {
      carMarker.current = leaflet.marker([to.latitude, to.longitude], { icon: leaflet.divIcon({ html: carSvg(serviceType === "taxi"), className: "ty-marker", iconSize: [54, 54], iconAnchor: [27, 27] }), zIndexOffset: 1000 }).addTo(m);
    }
    const rot = carMarker.current.getElement()?.querySelector<HTMLElement>(".ty-car-rot");
    if (rot) rot.style.transform = `rotate(${heading.current}deg)`;

    if (anim.current) cancelAnimationFrame(anim.current);
    const begin = from || to;
    const t0 = performance.now();
    const dur = from ? 1200 : 0;
    const step = (t: number) => {
      const k = dur ? Math.min(1, (t - t0) / dur) : 1;
      const e = 1 - Math.pow(1 - k, 3);
      const p = { latitude: begin.latitude + (to.latitude - begin.latitude) * e, longitude: begin.longitude + (to.longitude - begin.longitude) * e };
      carMarker.current?.setLatLng([p.latitude, p.longitude]);
      shown.current = p;
      if (k < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  }, [ready, car?.latitude, car?.longitude, car?.heading, serviceType]); // eslint-disable-line react-hooks/exhaustive-deps

  // Dashed route line and camera.
  useEffect(() => {
    const leaflet = L.current, m = map.current;
    if (!ready || !leaflet || !m) return;
    line.current?.remove(); line.current = null;
    if (car && target) {
      line.current = leaflet.polyline([[car.latitude, car.longitude], [target.latitude, target.longitude]], { color: "#E2001A", weight: 5, opacity: 0.75, dashArray: "2 10", lineCap: "round" }).addTo(m);
    }
    if (!follow) return;
    const pts: [number, number][] = [];
    if (car) pts.push([car.latitude, car.longitude]);
    if (target) pts.push([target.latitude, target.longitude]);
    if (pts.length === 2) {
      const key = phase + Math.round(pts[0][0] * 500) + Math.round(pts[0][1] * 500);
      if (fitted.current !== key) { m.fitBounds(pts, { padding: [70, 70], maxZoom: 17, animate: true }); fitted.current = key; }
    } else if (pts.length === 1) m.panTo(pts[0], { animate: true });
  }, [ready, car?.latitude, car?.longitude, target?.latitude, target?.longitude, phase, follow]); // eslint-disable-line react-hooks/exhaustive-deps

  const W = (v: Record<TaxiyaLanguage, string>) => pick(language, v);
  const nearby = eta !== null && eta <= 1 && km !== null && km < 0.15;
  const etaTitle = !car
    ? W({ es: "Esperando GPS del coche…", en: "Waiting for car GPS…", ru: "Ждём GPS машины…", fr: "En attente du GPS…", de: "Warte auf GPS…", it: "In attesa del GPS…", zh: "等待车辆 GPS…", nl: "Wachten op gps van de auto…", no: "Venter på bilens GPS…" })
    : eta === null
    ? W({ es: "En camino", en: "On the way", ru: "В пути", fr: "En route", de: "Unterwegs", it: "In viaggio", zh: "行驶中", nl: "Onderweg", no: "På vei" })
    : nearby
    ? (viewer === "driver"
        ? W({ es: "Has llegado", en: "You're here", ru: "Ты на месте", fr: "Vous y êtes", de: "Du bist da", it: "Sei arrivato", zh: "你已到达", nl: "Je bent er", no: "Du er framme" })
        : phase === "to_pickup"
        ? W({ es: "¡Ya está aquí!", en: "It's here!", ru: "Машина на месте!", fr: "Il est là !", de: "Ist da!", it: "È arrivato!", zh: "已到达！", nl: "Hij is er!", no: "Den er her!" })
        : W({ es: "Llegando", en: "Arriving", ru: "Подъезжаем", fr: "Arrivée", de: "Ankunft", it: "In arrivo", zh: "即将到达", nl: "Aankomst", no: "Fremme" }))
    : `~${eta} ${W({ es: "min", en: "min", ru: "мин", fr: "min", de: "Min.", it: "min", zh: "分钟", nl: "min", no: "min" })}`;
  const etaSub = nearby && phase === "to_pickup"
    ? W({ es: "en el punto de recogida", en: "at the pickup point", ru: "у места посадки", fr: "au point de départ", de: "am Abholort", it: "al punto di partenza", zh: "在上车点附近", nl: "bij de ophaalplek", no: "ved hentestedet" })
    : phase === "to_pickup"
    ? (viewer === "passenger"
        ? W({ es: "hasta que llegue tu coche", en: "until your car arrives", ru: "до приезда машины", fr: "avant l'arrivée", de: "bis dein Auto da ist", it: "all'arrivo dell'auto", zh: "车辆到达前", nl: "tot je auto er is", no: "til bilen kommer" })
        : W({ es: "hasta el pasajero", en: "to the passenger", ru: "до пассажира", fr: "jusqu'au passager", de: "zum Fahrgast", it: "al passeggero", zh: "到乘客处", nl: "tot de passagier", no: "til passasjeren" }))
    : W({ es: "hasta el destino", en: "to destination", ru: "до места назначения", fr: "jusqu'à destination", de: "bis zum Ziel", it: "alla destinazione", zh: "到目的地", nl: "tot de bestemming", no: "til reisemålet" });

  return (
    <div className={"relative overflow-hidden rounded-[28px] bg-[#E9ECEF] " + className}>
      <div ref={el} className="absolute inset-0" role="application" aria-label={W({ es: "Mapa del viaje en directo", en: "Live trip map", ru: "Карта поездки онлайн", fr: "Carte du trajet en direct", de: "Live-Fahrtkarte", it: "Mappa corsa dal vivo", zh: "实时行程地图", nl: "Live kaart van de rit", no: "Direktekart for turen" })} />

      {/* ETA card */}
      <div className="pointer-events-none absolute left-3 top-3 z-[500] flex items-center gap-3 rounded-2xl bg-[#E2001A] px-4 py-3 text-white shadow-[0_12px_30px_-10px_rgba(0,0,0,0.7)] backdrop-blur">
        <span className={stale ? "h-[9px] w-[9px] rounded-full bg-[#F59E0B]" : "ty-live-dot"} />
        <div>
          <p className="text-[22px] font-black leading-none tracking-tight text-[#FFCC00]">{etaTitle}</p>
          <p className="mt-1 text-[13px] font-semibold text-white/85">{etaSub}{km !== null ? ` · ${km < 1 ? Math.round(km * 1000) + " m" : km.toFixed(1).replace(".", ",") + " km"}` : ""}</p>
        </div>
      </div>
      {ageSec !== null && (
        <p className="pointer-events-none absolute bottom-3 left-3 z-[500] rounded-full bg-white/90 px-3 py-1 text-[12px] font-bold text-[#14151A] shadow">
          {stale ? "⚠ " : ""}GPS · {ageSec < 5 ? W({ es: "ahora", en: "now", ru: "сейчас", fr: "maintenant", de: "jetzt", it: "ora", zh: "刚刚", nl: "nu", no: "nå" }) : ageSec + " s"}
        </p>
      )}
      {!follow && (
        <button type="button" onClick={() => { fitted.current = ""; setFollow(true); }} className="absolute right-3 top-3 z-[500] flex h-11 items-center gap-2 rounded-full bg-white px-4 text-[14px] font-extrabold text-[#14151A] shadow-[0_8px_20px_-6px_rgba(0,0,0,0.4)]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2.5" fill="currentColor" /></svg>
          {W({ es: "Centrar", en: "Recenter", ru: "Центр", fr: "Recentrer", de: "Zentrieren", it: "Centra", zh: "居中", nl: "Centreren", no: "Sentrer" })}
        </button>
      )}
    </div>
  );
}

/** Opens turn-by-turn navigation in Google Maps or Waze. */
export function navigationLinks(point: LatLng) {
  const ll = point.latitude + "," + point.longitude;
  return {
    google: "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=" + ll,
    waze: "https://waze.com/ul?navigate=yes&ll=" + ll,
  };
}

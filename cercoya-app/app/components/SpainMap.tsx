"use client";

import { useEffect, useRef, useState } from "react";
import { provinceMapPoints } from "@/lib/spanish-coverage";
import { type TaxiyaLanguage, pick } from "@/lib/use-taxiya-language";
import { loadLeaflet } from "@/lib/leaflet-loader";

type LeafletMap = {
  setView(center: [number, number], zoom: number): LeafletMap;
  fitBounds(bounds: [[number, number], [number, number]], options?: { padding?: [number, number]; maxZoom?: number }): LeafletMap;
  remove(): void;
};
type LeafletMarker = { addTo(map: LeafletMap): LeafletMarker; bindPopup(text: string): LeafletMarker; openPopup(): void; remove(): void };
type LeafletLayer = { addTo(map: LeafletMap): LeafletLayer };
type LeafletIcon = object;
type LeafletNamespace = {
  map(element: HTMLElement, options: { scrollWheelZoom: boolean; zoomControl?: boolean }): LeafletMap;
  tileLayer(url: string, options: { attribution: string; maxZoom: number }): LeafletLayer;
  circleMarker(point: [number, number], options: { radius: number; color: string; fillColor: string; fillOpacity: number }): LeafletMarker;
  marker(point: [number, number], options: { icon: LeafletIcon; zIndexOffset?: number }): LeafletMarker;
  divIcon(options: { html: string; className: string; iconSize: [number, number]; iconAnchor: [number, number] }): LeafletIcon;
};

const TOP_TAXI = (color: string, sign: boolean) => `<svg viewBox="0 0 40 64" width="26" height="42" style="filter:drop-shadow(0 3px 3px rgba(0,0,0,.35))"><rect x="4" y="3" width="32" height="58" rx="11" fill="${color}" stroke="#1a1a1a" stroke-width="2"/><path d="M9 17 Q20 11 31 17 L29 25 Q20 22 11 25 Z" fill="#20303f"/><path d="M11 46 Q20 49 29 46 L30 53 Q20 56 10 53 Z" fill="#20303f"/><rect x="10" y="27" width="20" height="17" rx="3" fill="${color}" stroke="rgba(0,0,0,.25)"/>${sign ? '<rect x="14" y="31" width="12" height="7" rx="2" fill="#fff" stroke="#E2001A" stroke-width="1.5"/>' : ''}<rect x="2" y="16" width="4" height="7" rx="2" fill="#1a1a1a"/><rect x="34" y="16" width="4" height="7" rx="2" fill="#1a1a1a"/><rect x="2" y="42" width="4" height="7" rx="2" fill="#1a1a1a"/><rect x="34" y="42" width="4" height="7" rx="2" fill="#1a1a1a"/></svg>`;
const PIN = `<svg viewBox="0 0 48 60" width="44" height="55" style="filter:drop-shadow(0 4px 4px rgba(0,0,0,.35))"><path d="M24 2C12 2 3 11 3 23c0 15 21 34 21 34s21-19 21-34C45 11 36 2 24 2z" fill="#E2001A" stroke="#fff" stroke-width="3"/><circle cx="24" cy="19" r="6" fill="#fff"/><path d="M14 33c2-5 6-7 10-7s8 2 10 7" fill="#fff"/></svg>`;
const ME = `<div style="width:56px;height:56px;border-radius:50%;background:rgba(37,99,235,.18);display:grid;place-items:center"><div style="width:20px;height:20px;border-radius:50%;background:#2563eb;border:4px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4)"></div></div>`;

declare global {
  interface Window { L?: LeafletNamespace; }
}

const provinces = provinceMapPoints;



export type NearbyVehicleMarker = {
  marker_id: string;
  service_type: "taxi" | "vtc";
  make: string;
  model: string;
  distance_km: number;
  latitude: number;
  longitude: number;
};

type SpainMapProps = {
  vehicles?: NearbyVehicleMarker[];
  pickup?: { latitude: number; longitude: number } | null;
  pickupLabel?: string;
  title?: string;
  showCities?: boolean;
  showVehicleCount?: boolean;
  language?: TaxiyaLanguage;
  variant?: "card" | "hero";
  zoomControl?: boolean;
  /** Called when the passenger taps the location button, to fill in the pickup address too. */
  onLocate?: () => void;
};

export default function SpainMap({ vehicles = [], pickup = null, pickupLabel, title, showCities = true, showVehicleCount = true, language = "es", variant = "card", zoomControl = true, onLocate }: SpainMapProps) {
  const labels = { es: { pickup: "Tu punto de recogida", title: "TAXIYA · ESPAÑA", coverage: "Cobertura nacional · 50 provincias + Ceuta y Melilla", referenceCities: "52 territorios señalados", gps: "GPS del conductor", locate: "◎ Mi ubicación", locating: "Localizando…", mapError: "No se pudo cargar el mapa. Comprueba la conexión e inténtalo de nuevo.", location: "Activa la ubicación del teléfono para centrar el mapa.", marked: "Tu ubicación está marcada en el mapa.", denied: "No se pudo obtener la ubicación. Comprueba los permisos del navegador.", marker: "Tu ubicación", zone: "Zona inicial TAXIYA", available: "disponible", nearby: "vehículos disponibles cerca" }, en: { pickup: "Your pickup point", title: "TAXIYA · SPAIN", coverage: "Nationwide coverage · 50 provinces + Ceuta and Melilla", referenceCities: "52 territories marked", gps: "Driver GPS", locate: "◎ My location", locating: "Locating…", mapError: "Could not load the map. Check your connection and try again.", location: "Enable your phone location to center the map.", marked: "Your location is marked on the map.", denied: "Could not get your location. Check browser permissions.", marker: "Your location", zone: "TAXIYA launch area", available: "available", nearby: "nearby vehicles available" }, ru: { pickup: "Место подачи", title: "TAXIYA · ИСПАНИЯ", coverage: "Вся Испания · 50 провинций + Сеута и Мелилья", referenceCities: "Отмечены все 52 территории", gps: "GPS водителя", locate: "◎ Моё местоположение", locating: "Определяем…", mapError: "Не удалось загрузить карту. Проверьте соединение.", location: "Включите геолокацию телефона, чтобы центрировать карту.", marked: "Ваше местоположение отмечено на карте.", denied: "Не удалось определить местоположение. Проверьте разрешения браузера.", marker: "Ваше местоположение", zone: "Стартовая зона TAXIYA", available: "свободен", nearby: "машин рядом" }, fr: { pickup: "Votre point de prise en charge", title: "TAXIYA · ESPAGNE", coverage: "Couverture nationale · 50 provinces + Ceuta et Melilla", referenceCities: "52 territoires indiqués", gps: "GPS du chauffeur", locate: "◎ Ma position", locating: "Localisation…", mapError: "Impossible de charger la carte. Vérifiez votre connexion.", location: "Activez la localisation du téléphone pour centrer la carte.", marked: "Votre position est indiquée sur la carte.", denied: "Position indisponible. Vérifiez les autorisations du navigateur.", marker: "Votre position", zone: "Zone de lancement TAXIYA", available: "disponible", nearby: "véhicules à proximité" }, de: {"pickup":"Dein Abholpunkt","title":"TAXIYA · SPANIEN","coverage":"Landesweite Abdeckung · 50 Provinzen + Ceuta und Melilla","referenceCities":"52 Gebiete markiert","gps":"Fahrer-GPS","locate":"◎ Mein Standort","locating":"Standort wird ermittelt…","mapError":"Karte konnte nicht geladen werden. Prüfe deine Verbindung und versuche es erneut.","location":"Aktiviere den Standort deines Handys, um die Karte zu zentrieren.","marked":"Dein Standort ist auf der Karte markiert.","denied":"Standort nicht verfügbar. Prüfe die Browserberechtigungen.","marker":"Dein Standort","zone":"TAXIYA-Startgebiet","available":"verfügbar","nearby":"Fahrzeuge in der Nähe verfügbar"}, it: {"pickup":"Il tuo punto di partenza","title":"TAXIYA · SPAGNA","coverage":"Copertura nazionale · 50 province + Ceuta e Melilla","referenceCities":"52 territori segnati","gps":"GPS autista","locate":"◎ La mia posizione","locating":"Localizzazione…","mapError":"Impossibile caricare la mappa. Controlla la connessione e riprova.","location":"Attiva la posizione del telefono per centrare la mappa.","marked":"La tua posizione è segnata sulla mappa.","denied":"Impossibile ottenere la posizione. Controlla i permessi del browser.","marker":"La tua posizione","zone":"Zona di lancio TAXIYA","available":"disponibili","nearby":"veicoli disponibili nelle vicinanze"}, zh: {"pickup":"你的上车点","title":"TAXIYA · 西班牙","coverage":"全国覆盖 · 50 个省 + 休达和梅利利亚","referenceCities":"已标注 52 个地区","gps":"司机 GPS","locate":"◎ 我的位置","locating":"正在定位…","mapError":"无法加载地图，请检查网络后重试。","location":"开启手机定位以将地图居中。","marked":"你的位置已在地图上标出。","denied":"无法获取位置，请检查浏览器权限。","marker":"你的位置","zone":"TAXIYA 首发区域","available":"辆可用","nearby":"辆车在附近可用"}, nl: { pickup: "Jouw ophaalplek", title: "TAXIYA · SPANJE", coverage: "Heel Spanje · 50 provincies + Ceuta en Melilla", referenceCities: "52 gebieden gemarkeerd", gps: "Gps van chauffeurs", locate: "◎ Mijn locatie", locating: "Locatie zoeken…", mapError: "De kaart kon niet worden geladen. Controleer je verbinding en probeer het opnieuw.", location: "Zet de locatie van je telefoon aan om de kaart te centreren.", marked: "Je locatie staat op de kaart.", denied: "We konden je locatie niet bepalen. Controleer de rechten van de browser.", marker: "Jouw locatie", zone: "Startgebied van TAXIYA", available: "beschikbaar", nearby: "voertuigen in de buurt beschikbaar" }, no: { pickup: "Hentestedet ditt", title: "TAXIYA · SPANIA", coverage: "Hele Spania · 50 provinser + Ceuta og Melilla", referenceCities: "52 områder markert", gps: "Sjåførenes GPS", locate: "◎ Min posisjon", locating: "Finner posisjon…", mapError: "Kartet kunne ikke lastes. Sjekk nettet og prøv igjen.", location: "Slå på posisjon på telefonen for å sentrere kartet.", marked: "Posisjonen din er markert på kartet.", denied: "Vi fant ikke posisjonen din. Sjekk tillatelsene i nettleseren.", marker: "Din posisjon", zone: "TAXIYAs startområde", available: "ledig", nearby: "ledige biler i nærheten" } }[language];
  const displayPickupLabel = pickupLabel || labels.pickup;
  const displayTitle = title || labels.title;
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const vehicleMarkers = useRef<LeafletMarker[]>([]);
  const pickupMarker = useRef<LeafletMarker | null>(null);
  const userLocationMarker = useRef<LeafletMarker | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [status, setStatus] = useState<"location" | "marked" | "denied" | "mapError" | null>(null);
  const [locating, setLocating] = useState(false);


  useEffect(() => {
    let cancelled = false;
    const start = () => {
      if (cancelled || !element.current || !window.L || map.current) return;
      const leaflet = window.L;
      const instance = leaflet.map(element.current, { scrollWheelZoom: false, zoomControl });
      const latitudes = provinces.map((province) => province.point[0]);
      const longitudes = provinces.map((province) => province.point[1]);
      if (variant === "hero") instance.setView([38.5411, -0.1225], 13);
      else instance.fitBounds([
        [Math.min(...latitudes), Math.min(...longitudes)],
        [Math.max(...latitudes), Math.max(...longitudes)],
      ], { padding: [24, 24], maxZoom: 6 });
      const tileUrl = process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
      const tileAttribution = process.env.NEXT_PUBLIC_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
      leaflet.tileLayer(tileUrl, {
        maxZoom: 19,
        attribution: tileAttribution,
      }).addTo(instance);
      if (showCities && variant !== "hero") provinces.forEach((province) => {
        leaflet.circleMarker(province.point, {
          radius: 7, color: "#ffffff", fillColor: "#E2001A", fillOpacity: 1,
        }).addTo(instance).bindPopup(province.name + " · " + labels.zone);
      });
      map.current = instance;
      window.requestAnimationFrame(() => { if (!cancelled) setMapReady(true); });
    };

    if (window.L) start();
    else loadLeaflet().then(start).catch(() => { if (!cancelled) setStatus("mapError"); });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      vehicleMarkers.current = [];
      pickupMarker.current = null;
      userLocationMarker.current?.remove();
      userLocationMarker.current = null;
    };
  }, [labels.mapError, labels.zone, showCities, variant, zoomControl]);

  useEffect(() => {
    if (!mapReady || !map.current || !window.L) return;
    vehicleMarkers.current.forEach((marker) => marker.remove());
    vehicleMarkers.current = vehicles.map((vehicle) => {
      const icon = window.L!.divIcon({ html: TOP_TAXI(vehicle.service_type === "taxi" ? "#FFFFFF" : "#1F1F1F", vehicle.service_type === "taxi"), className: "taxiya-car", iconSize: [26, 42], iconAnchor: [13, 21] });
      return window.L!.marker([vehicle.latitude, vehicle.longitude], { icon }).addTo(map.current as LeafletMap).bindPopup(
        (vehicle.service_type === "taxi" ? "Taxi" : "VTC") + " " + labels.available + " · " +
        vehicle.make + " " + vehicle.model + " · " + vehicle.distance_km.toFixed(1) + " km",
      );
    });

    if (pickup) {
      map.current.setView([pickup.latitude, pickup.longitude], 13);
      pickupMarker.current?.remove();
      pickupMarker.current = window.L.marker([pickup.latitude, pickup.longitude], {
        icon: window.L.divIcon({ html: PIN, className: "taxiya-pin", iconSize: [44, 55], iconAnchor: [22, 54] }), zIndexOffset: 1000,
      }).addTo(map.current).bindPopup(displayPickupLabel);
    } else {
      pickupMarker.current?.remove();
      pickupMarker.current = null;
    }
  }, [mapReady, vehicles, pickup, displayPickupLabel, showCities, labels.available]);

  useEffect(() => {
    if (variant !== "hero" || !mapReady || !navigator.permissions) return;
    navigator.permissions.query({ name: "geolocation" as PermissionName }).then((result) => {
      if (result.state === "granted") locate();
    }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant, mapReady]);

  function locate() {
    if (!navigator.geolocation || !map.current || !window.L) {
      setStatus("location");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point: [number, number] = [position.coords.latitude, position.coords.longitude];
        if (!map.current) return; // the page was left while the phone was still locating
        map.current.setView(point, 14);
        userLocationMarker.current?.remove();
        if (window.L) {
          userLocationMarker.current = window.L.marker(point, {
            icon: window.L.divIcon({ html: ME, className: "taxiya-me", iconSize: [56, 56], iconAnchor: [28, 28] }),
          }).addTo(map.current as LeafletMap).bindPopup(labels.marker);
          if (variant !== "hero") userLocationMarker.current.openPopup();
        }
        setStatus("marked");
        setLocating(false);
      },
      () => {
        setStatus("denied");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 },
    );
  }

  if (variant === "hero") {
    return (
      <div className="relative h-full w-full">
        <div ref={element} className="taxiya-hero-map h-full w-full bg-[#EDE6D6]" aria-label={labels.marker} role="application" />
        <button type="button" onClick={() => { locate(); onLocate?.(); }} disabled={locating} aria-label={labels.locate} className="absolute bottom-14 lg:bottom-52 right-4 z-[500] grid h-14 w-14 place-items-center rounded-full bg-white text-[#1a1a1a] shadow-[0_6px_18px_rgba(0,0,0,0.3)] disabled:opacity-60">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2.5" fill="currentColor" /><path d="M12 1v4M12 19v4M1 12h4M19 12h4" /></svg>
        </button>
        {status && status !== "marked" && <p role="status" className="absolute left-4 right-20 top-16 z-[500] rounded-xl bg-white/95 px-3 py-2 text-xs font-semibold text-[#28191A] shadow">{labels[status]}</p>}
      </div>
    );
  }

  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-[#FFCC00] bg-white p-3 shadow-[0_25px_70px_-35px_rgba(184,0,15,0.22)]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-[#E2001A]">{displayTitle}</p>
          {showCities && <p className="text-sm font-extrabold text-[#28191A]">{labels.coverage}</p>}
        </div>
        <button type="button" onClick={locate} disabled={locating} className="rounded-xl bg-[#E2001A] px-3 py-2 text-xs font-bold text-white disabled:opacity-60">
          {locating ? labels.locating : labels.locate}
        </button>
      </div>
      <div ref={element} className="h-[420px] w-full rounded-2xl bg-[#FFCC00] sm:h-[520px]" aria-label={pick(language, { es: "Mapa interactivo de España", en: "Interactive map of Spain", ru: "Интерактивная карта Испании", fr: "Carte interactive de l’Espagne", de: "Interaktive Karte von Spanien", it: "Mappa interattiva della Spagna", zh: "西班牙互动地图", nl: "Interactieve kaart van Spanje", no: "Interaktivt kart over Spania" })} />
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3"><p className="text-xs text-[#625B5B]" role="status">{status ? labels[status] : showCities ? labels.coverage : labels.gps}</p>{showVehicleCount && <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#625B5B]"><span className="h-2.5 w-2.5 rounded-full bg-[#E2001A]" /> {labels.referenceCities} · <span className="h-2.5 w-2.5 rounded-full bg-[#FFCC00]" /> {vehicles.length} {labels.nearby}</span>}</div>
    </section>
  );
}

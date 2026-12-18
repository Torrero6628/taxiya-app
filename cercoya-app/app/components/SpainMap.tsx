"use client";

import { useEffect, useRef, useState } from "react";
import { provinceMapPoints } from "@/lib/spanish-coverage";
import { type TaxiyaLanguage, pick } from "@/lib/use-taxiya-language";

type LeafletMap = {
  setView(center: [number, number], zoom: number): LeafletMap;
  fitBounds(bounds: [[number, number], [number, number]], options?: { padding?: [number, number]; maxZoom?: number }): LeafletMap;
  remove(): void;
};
type LeafletMarker = { addTo(map: LeafletMap): LeafletMarker; bindPopup(text: string): LeafletMarker; openPopup(): void; remove(): void };
type LeafletLayer = { addTo(map: LeafletMap): LeafletLayer };
type LeafletNamespace = {
  map(element: HTMLElement, options: { scrollWheelZoom: boolean }): LeafletMap;
  tileLayer(url: string, options: { attribution: string; maxZoom: number }): LeafletLayer;
  circleMarker(point: [number, number], options: { radius: number; color: string; fillColor: string; fillOpacity: number }): LeafletMarker;
};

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
};

export default function SpainMap({ vehicles = [], pickup = null, pickupLabel, title, showCities = true, showVehicleCount = true, language = "es" }: SpainMapProps) {
  const labels = { es: { pickup: "Tu punto de recogida", title: "TAXIYA · ESPAÑA", coverage: "Cobertura nacional · 50 provincias + Ceuta y Melilla", referenceCities: "52 territorios señalados", gps: "GPS del conductor", locate: "◎ Mi ubicación", locating: "Localizando…", mapError: "No se pudo cargar el mapa. Comprueba la conexión e inténtalo de nuevo.", location: "Activa la ubicación del teléfono para centrar el mapa.", marked: "Tu ubicación está marcada en el mapa.", denied: "No se pudo obtener la ubicación. Comprueba los permisos del navegador.", marker: "Tu ubicación", zone: "Zona inicial TAXIYA", available: "disponible", nearby: "vehículos disponibles cerca" }, en: { pickup: "Your pickup point", title: "TAXIYA · SPAIN", coverage: "Nationwide coverage · 50 provinces + Ceuta and Melilla", referenceCities: "52 territories marked", gps: "Driver GPS", locate: "◎ My location", locating: "Locating…", mapError: "Could not load the map. Check your connection and try again.", location: "Enable your phone location to center the map.", marked: "Your location is marked on the map.", denied: "Could not get your location. Check browser permissions.", marker: "Your location", zone: "TAXIYA launch area", available: "available", nearby: "nearby vehicles available" }, ru: { pickup: "Место подачи", title: "TAXIYA · ИСПАНИЯ", coverage: "Вся Испания · 50 провинций + Сеута и Мелилья", referenceCities: "Отмечены все 52 территории", gps: "GPS водителя", locate: "◎ Моё местоположение", locating: "Определяем…", mapError: "Не удалось загрузить карту. Проверьте соединение.", location: "Включите геолокацию телефона, чтобы центрировать карту.", marked: "Ваше местоположение отмечено на карте.", denied: "Не удалось определить местоположение. Проверьте разрешения браузера.", marker: "Ваше местоположение", zone: "Стартовая зона TAXIYA", available: "свободен", nearby: "машин рядом" }, fr: { pickup: "Votre point de prise en charge", title: "TAXIYA · ESPAGNE", coverage: "Couverture nationale · 50 provinces + Ceuta et Melilla", referenceCities: "52 territoires indiqués", gps: "GPS du chauffeur", locate: "◎ Ma position", locating: "Localisation…", mapError: "Impossible de charger la carte. Vérifiez votre connexion.", location: "Activez la localisation du téléphone pour centrer la carte.", marked: "Votre position est indiquée sur la carte.", denied: "Position indisponible. Vérifiez les autorisations du navigateur.", marker: "Votre position", zone: "Zone de lancement TAXIYA", available: "disponible", nearby: "véhicules à proximité" }, de: {"pickup":"Dein Abholpunkt","title":"TAXIYA · SPANIEN","coverage":"Landesweite Abdeckung · 50 Provinzen + Ceuta und Melilla","referenceCities":"52 Gebiete markiert","gps":"Fahrer-GPS","locate":"◎ Mein Standort","locating":"Standort wird ermittelt…","mapError":"Karte konnte nicht geladen werden. Prüfe deine Verbindung und versuche es erneut.","location":"Aktiviere den Standort deines Handys, um die Karte zu zentrieren.","marked":"Dein Standort ist auf der Karte markiert.","denied":"Standort nicht verfügbar. Prüfe die Browserberechtigungen.","marker":"Dein Standort","zone":"TAXIYA-Startgebiet","available":"verfügbar","nearby":"Fahrzeuge in der Nähe verfügbar"}, it: {"pickup":"Il tuo punto di partenza","title":"TAXIYA · SPAGNA","coverage":"Copertura nazionale · 50 province + Ceuta e Melilla","referenceCities":"52 territori segnati","gps":"GPS autista","locate":"◎ La mia posizione","locating":"Localizzazione…","mapError":"Impossibile caricare la mappa. Controlla la connessione e riprova.","location":"Attiva la posizione del telefono per centrare la mappa.","marked":"La tua posizione è segnata sulla mappa.","denied":"Impossibile ottenere la posizione. Controlla i permessi del browser.","marker":"La tua posizione","zone":"Zona di lancio TAXIYA","available":"disponibili","nearby":"veicoli disponibili nelle vicinanze"}, zh: {"pickup":"你的上车点","title":"TAXIYA · 西班牙","coverage":"全国覆盖 · 50 个省 + 休达和梅利利亚","referenceCities":"已标注 52 个地区","gps":"司机 GPS","locate":"◎ 我的位置","locating":"正在定位…","mapError":"无法加载地图，请检查网络后重试。","location":"开启手机定位以将地图居中。","marked":"你的位置已在地图上标出。","denied":"无法获取位置，请检查浏览器权限。","marker":"你的位置","zone":"TAXIYA 首发区域","available":"辆可用","nearby":"辆车在附近可用"} }[language];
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
      const instance = leaflet.map(element.current, { scrollWheelZoom: false });
      const latitudes = provinces.map((province) => province.point[0]);
      const longitudes = provinces.map((province) => province.point[1]);
      instance.fitBounds([
        [Math.min(...latitudes), Math.min(...longitudes)],
        [Math.max(...latitudes), Math.max(...longitudes)],
      ], { padding: [24, 24], maxZoom: 6 });
      const tileUrl = process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
      const tileAttribution = process.env.NEXT_PUBLIC_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
      leaflet.tileLayer(tileUrl, {
        maxZoom: 19,
        attribution: tileAttribution,
      }).addTo(instance);
      if (showCities) provinces.forEach((province) => {
        leaflet.circleMarker(province.point, {
          radius: 7, color: "#ffffff", fillColor: "#AA151B", fillOpacity: 1,
        }).addTo(instance).bindPopup(province.name + " · " + labels.zone);
      });
      map.current = instance;
      window.requestAnimationFrame(() => { if (!cancelled) setMapReady(true); });
    };

    if (window.L) start();
    else {
      const existing = document.querySelector<HTMLScriptElement>('script[data-taxiya-leaflet="true"]');
      const script = existing || document.createElement("script");
      if (!existing) {
        script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
        script.async = true;
        script.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";
        script.crossOrigin = "anonymous";
        script.dataset.taxiyaLeaflet = "true";
        document.head.appendChild(script);
      }
      script.addEventListener("load", start);
      script.addEventListener("error", () => {
        if (!cancelled) setStatus("mapError");
      });
    }
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      vehicleMarkers.current = [];
      pickupMarker.current = null;
      userLocationMarker.current?.remove();
      userLocationMarker.current = null;
    };
  }, [labels.mapError, labels.zone, showCities]);

  useEffect(() => {
    if (!mapReady || !map.current || !window.L) return;
    vehicleMarkers.current.forEach((marker) => marker.remove());
    vehicleMarkers.current = vehicles.map((vehicle) => {
      const color = vehicle.service_type === "taxi" ? "#AA151B" : "#F1BF00";
      return window.L!.circleMarker([vehicle.latitude, vehicle.longitude], {
        radius: 8, color: "#ffffff", fillColor: color, fillOpacity: 1,
      }).addTo(map.current as LeafletMap).bindPopup(
        (vehicle.service_type === "taxi" ? "Taxi" : "VTC") + " " + labels.available + " · " +
        vehicle.make + " " + vehicle.model + " · " + vehicle.distance_km.toFixed(1) + " km",
      );
    });

    if (pickup) {
      map.current.setView([pickup.latitude, pickup.longitude], 13);
      pickupMarker.current?.remove();
      pickupMarker.current = window.L.circleMarker([pickup.latitude, pickup.longitude], {
        radius: 10, color: "#ffffff", fillColor: "#F1BF00", fillOpacity: 1,
      }).addTo(map.current).bindPopup(displayPickupLabel);
    } else {
      pickupMarker.current?.remove();
      pickupMarker.current = null;
    }
  }, [mapReady, vehicles, pickup, displayPickupLabel, showCities, labels.available]);

  function locate() {
    if (!navigator.geolocation || !map.current || !window.L) {
      setStatus("location");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point: [number, number] = [position.coords.latitude, position.coords.longitude];
        map.current?.setView(point, 14);
        userLocationMarker.current?.remove();
        if (window.L) {
          userLocationMarker.current = window.L.circleMarker(point, {
            radius: 10, color: "#ffffff", fillColor: "#F1BF00", fillOpacity: 1,
          }).addTo(map.current as LeafletMap).bindPopup(labels.marker);
          userLocationMarker.current.openPopup();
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

  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-[#F1BF00] bg-white p-3 shadow-[0_25px_70px_-35px_rgba(135,15,22,0.22)]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-[#AA151B]">{displayTitle}</p>
          {showCities && <p className="text-sm font-extrabold text-[#28191A]">{labels.coverage}</p>}
        </div>
        <button type="button" onClick={locate} disabled={locating} className="rounded-xl bg-[#AA151B] px-3 py-2 text-xs font-bold text-white disabled:opacity-60">
          {locating ? labels.locating : labels.locate}
        </button>
      </div>
      <div ref={element} className="h-[420px] w-full rounded-2xl bg-[#F1BF00] sm:h-[520px]" aria-label={pick(language, { es: "Mapa interactivo de España", en: "Interactive map of Spain", ru: "Интерактивная карта Испании", fr: "Carte interactive de l’Espagne", de: "Interaktive Karte von Spanien", it: "Mappa interattiva della Spagna", zh: "西班牙互动地图" })} />
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3"><p className="text-xs text-[#625B5B]" role="status">{status ? labels[status] : showCities ? labels.coverage : labels.gps}</p>{showVehicleCount && <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#625B5B]"><span className="h-2.5 w-2.5 rounded-full bg-[#AA151B]" /> {labels.referenceCities} · <span className="h-2.5 w-2.5 rounded-full bg-[#F1BF00]" /> {vehicles.length} {labels.nearby}</span>}</div>
    </section>
  );
}

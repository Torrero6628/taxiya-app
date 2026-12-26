"use client";

import LiveTripMap, { navigationLinks } from "../components/LiveTripMap";
import { useGeocode } from "@/lib/use-geocode";
import { type TaxiyaLanguage, pick } from "@/lib/use-taxiya-language";

type Props = {
  trip: {
    service_type: "taxi" | "vtc";
    status: "accepted" | "driver_arriving" | "in_progress";
    pickup_address: string;
    destination_address: string;
    pickup_latitude?: number | null;
    pickup_longitude?: number | null;
    destination_latitude?: number | null;
    destination_longitude?: number | null;
  };
  me: { latitude: number; longitude: number; heading: number | null; at: number } | null;
  language: TaxiyaLanguage;
};

// Driver's live view: own car moving on the map, the passenger's pickup point (or the
// destination once the ride has started) and one-tap navigation in Google Maps or Waze.
export default function DriverTripMap({ trip, me, language }: Props) {
  const L = (v: Record<TaxiyaLanguage, string>) => pick(language, v);
  const toDestination = trip.status === "in_progress";
  const pickupKnown = trip.pickup_latitude != null && trip.pickup_longitude != null ? { latitude: trip.pickup_latitude, longitude: trip.pickup_longitude } : null;
  const destKnown = trip.destination_latitude != null && trip.destination_longitude != null ? { latitude: trip.destination_latitude, longitude: trip.destination_longitude } : null;
  const pickup = useGeocode(trip.pickup_address, pickupKnown);
  const destination = useGeocode(toDestination ? trip.destination_address : null, destKnown);
  const target = toDestination ? destination : pickup;
  const links = target ? navigationLinks(target) : null;
  const heading = me && me.heading !== null && Number.isFinite(me.heading) ? me.heading : null;

  return (
    <div className="mt-4">
      <LiveTripMap
        language={language}
        viewer="driver"
        serviceType={trip.service_type}
        phase={toDestination ? "to_destination" : "to_pickup"}
        car={me ? { latitude: me.latitude, longitude: me.longitude, heading } : null}
        pickup={pickup}
        destination={destination}
        updatedAt={me?.at ?? null}
        className="h-[46vh] min-h-[300px]"
      />
      {links ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={links.google} target="_blank" rel="noopener noreferrer" className="ty-btn ty-btn-dark !min-h-[58px] whitespace-nowrap !px-3 text-[16px]">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFCC00" strokeWidth="2.4" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l18-8-8 18-2-8z" /></svg>
            Google Maps
          </a>
          <a href={links.waze} target="_blank" rel="noopener noreferrer" className="ty-btn ty-btn-ghost !min-h-[58px] whitespace-nowrap !px-3 text-[16px]">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M5 17a7 7 0 1 1 13.5-2.5c.6 1.6 1.5 2.5 1.5 2.5h-3M9 19a1.5 1.5 0 1 1-3 0M17 19a1.5 1.5 0 1 1-3 0" /><circle cx="10" cy="10" r=".8" fill="currentColor" /><circle cx="14" cy="10" r=".8" fill="currentColor" /></svg>
            Waze
          </a>
        </div>
      ) : (
        <p className="mt-3 rounded-2xl bg-[#F1F2F5] p-3 text-[15px] font-semibold text-[#5B5F6B]">{L({ es: "Buscando la dirección en el mapa…", en: "Finding the address on the map…", ru: "Ищем адрес на карте…", fr: "Recherche de l'adresse…", de: "Adresse wird gesucht…", it: "Ricerca indirizzo…", zh: "正在地图上查找地址…", nl: "Adres op de kaart zoeken…", no: "Finner adressen på kartet…" })}</p>
      )}
      <p className="mt-2 text-center text-[13px] font-semibold text-[#8A8F9C]">{toDestination
        ? L({ es: "Navegación hasta el destino", en: "Navigation to destination", ru: "Навигация до места назначения", fr: "Navigation vers la destination", de: "Navigation zum Ziel", it: "Navigazione alla destinazione", zh: "导航至目的地", nl: "Navigatie naar de bestemming", no: "Navigasjon til reisemålet" })
        : L({ es: "Navegación hasta el pasajero", en: "Navigation to the passenger", ru: "Навигация до пассажира", fr: "Navigation vers le passager", de: "Navigation zum Fahrgast", it: "Navigazione al passeggero", zh: "导航至乘客处", nl: "Navigatie naar de passagier", no: "Navigasjon til passasjeren" })}</p>
    </div>
  );
}

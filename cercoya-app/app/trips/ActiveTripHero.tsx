"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import RideChat from "../components/RideChat";
import LiveTripMap from "../components/LiveTripMap";
import { useGeocode } from "@/lib/use-geocode";
import { type TaxiyaLanguage, pick } from "@/lib/use-taxiya-language";
import { BOOK_BUTTON, NO_TAXI_YET, passengerStep, SEARCH_PATIENCE_MS, TAXI_DETAILS, type PassengerStepKey } from "./passenger-step";

export type HeroTrip = {
  id: string;
  service_type: "taxi" | "vtc";
  status: string;
  requested_at: string;
  pickup_address: string;
  destination_address: string;
  driver_latitude: number | null;
  driver_longitude: number | null;
  driver_location_updated_at: string | null;
  pickup_latitude?: number | null;
  pickup_longitude?: number | null;
  destination_latitude?: number | null;
  destination_longitude?: number | null;
};

const ORDER = ["requested", "accepted", "driver_arriving", "in_progress", "completed"] as const;

function Stepper({ status, language }: { status: string; language: TaxiyaLanguage }) {
  const L = (v: Record<TaxiyaLanguage, string>) => pick(language, v);
  const labels = [
    L({ es: "Pedido", en: "Booked", ru: "Заказ", fr: "Demandé", de: "Bestellt", it: "Richiesta", zh: "已下单", nl: "Besteld", no: "Bestilt" }),
    L({ es: "Aceptado", en: "Accepted", ru: "Принят", fr: "Accepté", de: "Angenommen", it: "Accettata", zh: "已接单", nl: "Geaccepteerd", no: "Godtatt" }),
    L({ es: "En camino", en: "Coming", ru: "Едет", fr: "En route", de: "Kommt", it: "Arriva", zh: "赶来中", nl: "Onderweg", no: "På vei" }),
    L({ es: "Viaje", en: "Ride", ru: "Поездка", fr: "Trajet", de: "Fahrt", it: "Corsa", zh: "行程", nl: "Rit", no: "Bestill" }),
    L({ es: "Fin", en: "Done", ru: "Финиш", fr: "Fin", de: "Ende", it: "Fine", zh: "结束", nl: "Klaar", no: "Ferdig" }),
  ];
  const at = Math.max(0, ORDER.indexOf(status as (typeof ORDER)[number]));
  return (
    <><ol className="mt-5 grid grid-cols-5 gap-1.5" aria-label="progress">
      {labels.map((label, i) => (
        <li key={label} className="flex flex-col items-center gap-1.5">
          <span className={`h-2 w-full rounded-full transition-all duration-700 ${i < at ? "bg-[#E2001A]" : i === at ? "bg-[#FFCC00]" : "bg-[#E3E5EA]"}`} />
          <span className={`sr-only text-[12.5px] font-extrabold sm:not-sr-only ${i === at ? "text-[#14151A]" : "text-[#8A8F9C]"}`}>{label}</span>
        </li>
      ))}
    </ol>
    {/* Five words do not fit side by side on a phone: only the current step is written there. */}
    <p className="mt-2.5 text-center text-[15px] font-extrabold text-[#14151A] sm:hidden" aria-hidden="true">{labels[Math.max(0, Math.min(at, labels.length - 1))]}</p></>
  );
}

type Taxi = { tripId: string; driver: string | null; car: string | null; plate: string | null; licence: string | null };

/** Which taxi is coming: driver's first name, car and number plate, so the passenger gets into the right one. */
function useTaxi(tripId: string | null) {
  const [taxi, setTaxi] = useState<Taxi | null>(null);
  useEffect(() => {
    if (!tripId) return;
    let live = true;
    let retry: number | undefined;
    const load = async () => {
      const session = await getTaxiyaSession();
      const response = session ? await fetch("/api/trips/people?trip_id=" + tripId, { headers: { Authorization: "Bearer " + session.access_token }, cache: "no-store" }).catch(() => null) : null;
      const result = response?.ok ? await response.json().catch(() => null) as { driver?: { name?: string | null }; vehicle?: { make: string; model: string; plate: string; licence: string | null } | null } | null : null;
      if (!live) return;
      if (result?.vehicle) setTaxi({ tripId, driver: result.driver?.name || null, car: [result.vehicle.make, result.vehicle.model].filter(Boolean).join(" "), plate: result.vehicle.plate, licence: result.vehicle.licence });
      else retry = window.setTimeout(() => void load(), 8000);
    };
    void load();
    return () => { live = false; window.clearTimeout(retry); };
  }, [tripId]);
  return taxi && taxi.tripId === tripId ? taxi : null;
}

/** True once the search has lasted longer than a passenger should wait without an explanation. */
function useLongSearch(requestedAt: string | null) {
  const [late, setLate] = useState<string | null>(null);
  useEffect(() => {
    if (!requestedAt) return;
    const wait = Math.max(0, new Date(requestedAt).getTime() + SEARCH_PATIENCE_MS - Date.now());
    const timer = window.setTimeout(() => setLate(requestedAt), wait);
    return () => window.clearTimeout(timer);
  }, [requestedAt]);
  return late !== null && late === requestedAt;
}

export default function ActiveTripHero({ trip, stepKey, language, children }: { children?: React.ReactNode; trip: HeroTrip | null; stepKey: PassengerStepKey; language: TaxiyaLanguage }) {
  const longSearch = useLongSearch(trip?.status === "requested" ? trip.requested_at : null);
  const step = longSearch ? NO_TAXI_YET[language] : passengerStep(stepKey, language);
  const taxi = useTaxi(trip && ["accepted", "driver_arriving", "in_progress"].includes(trip.status) ? trip.id : null);
  const pickupKnown = trip && trip.pickup_latitude != null && trip.pickup_longitude != null ? { latitude: trip.pickup_latitude, longitude: trip.pickup_longitude } : null;
  const destKnown = trip && trip.destination_latitude != null && trip.destination_longitude != null ? { latitude: trip.destination_latitude, longitude: trip.destination_longitude } : null;
  const destination = useGeocode(trip && trip.status === "in_progress" ? trip.destination_address : null, destKnown);
  const car = trip && trip.driver_latitude != null && trip.driver_longitude != null ? { latitude: trip.driver_latitude, longitude: trip.driver_longitude } : null;
  const showMap = trip && ["accepted", "driver_arriving", "in_progress"].includes(trip.status);
  const searching = trip?.status === "requested";

  return (
    <section role="status" aria-live="polite" className="ty-rise mt-2 overflow-hidden rounded-[28px] border-[3px] border-[#E2001A] bg-[#FFCC00] text-[#14151A]">
      <div className="p-5 sm:p-6">
        <div className="flex items-start gap-4">
          {searching ? (
            <span className="relative grid h-14 w-14 shrink-0 place-items-center">
              <span className="ty-radar" /><span className="ty-radar r2" /><span className="ty-radar r3" />
              <span className="relative grid h-12 w-12 place-items-center rounded-full bg-[#E2001A] text-2xl">🚕</span>
            </span>
          ) : (
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#E2001A] text-3xl">{stepKey === "rate" ? "⭐" : stepKey === "in_progress" ? "🛣️" : stepKey === "done" || stepKey === "none" ? "👋" : "🚕"}</span>
          )}
          <div className="min-w-0">
            <p className="text-[26px] font-black leading-tight tracking-tight text-[#B8000F]">{step.title}</p>
            <p className="mt-1.5 text-[17px] font-semibold leading-snug text-[#14151A]">{step.text}</p>
          </div>
        </div>
        {trip && <div className="rounded-2xl bg-white p-1 text-[#14151A] mt-5"><div className="px-4 pb-4"><Stepper status={trip.status} language={language} /></div></div>}
        {taxi && <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-white p-4">
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-[#5B5F6B]">{TAXI_DETAILS[language].title}{taxi.licence ? " · " + TAXI_DETAILS[language].licence + " " + taxi.licence : ""}</p>
            <p className="mt-0.5 text-[18px] font-black leading-tight">{taxi.car}</p>
            {taxi.driver && <p className="mt-0.5 text-[16px] font-semibold">{taxi.driver}</p>}
          </div>
          {taxi.plate && <span className="shrink-0 whitespace-nowrap rounded-lg border-2 border-[#14151A] px-3 py-2 text-[19px] font-black tracking-wider">{taxi.plate}</span>}
        </div>}
        {children}
        {showMap && trip && <RideChat tripId={trip.id} viewer="passenger" language={language} />}
        {(stepKey === "none" || stepKey === "done") && <Link href="/" className="ty-btn ty-btn-red mt-5 w-full !min-h-[60px] text-lg">{BOOK_BUTTON[language]} →</Link>}
      </div>
      {showMap && trip && (
        <div className="px-2 pb-2">
          <LiveTripMap
            language={language}
            viewer="passenger"
            serviceType={trip.service_type}
            phase={trip.status === "in_progress" ? "to_destination" : "to_pickup"}
            car={car}
            pickup={pickupKnown}
            destination={destination}
            updatedAt={trip.driver_location_updated_at}
            className="h-[52vh] min-h-[320px]"
          />
        </div>
      )}
    </section>
  );
}

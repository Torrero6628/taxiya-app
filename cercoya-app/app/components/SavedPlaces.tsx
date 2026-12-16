"use client";

import { useEffect, useState } from "react";

type Language = "es" | "en" | "ru" | "fr";
type Slot = "home" | "work" | "other";
type Places = Record<Slot, string>;

const EMPTY: Places = { home: "", work: "", other: "" };
const STORAGE_KEY = "taxiya_saved_places_v1";

const copy = {
  es: { title: "Direcciones favoritas", note: "Guardadas solo en este dispositivo.", home: "Casa", work: "Trabajo", other: "Otra", save: "Guardar recogida", pickup: "Usar para recogida", destination: "Usar como destino", empty: "Guarda una dirección para usarla más rápido la próxima vez." },
  en: { title: "Saved places", note: "Stored on this device only.", home: "Home", work: "Work", other: "Other", save: "Save pickup", pickup: "Use for pickup", destination: "Use as destination", empty: "Save an address to reuse it next time." },
  ru: { title: "Избранные адреса", note: "Хранятся только на этом устройстве.", home: "Дом", work: "Работа", other: "Другое", save: "Сохранить подачу", pickup: "Поставить на подачу", destination: "Поставить как пункт назначения", empty: "Сохрани адрес, чтобы быстрее использовать его в следующий раз." },
  fr: { title: "Adresses favorites", note: "Enregistrées sur cet appareil uniquement.", home: "Maison", work: "Travail", other: "Autre", save: "Enregistrer le départ", pickup: "Utiliser au départ", destination: "Utiliser comme destination", empty: "Enregistrez une adresse pour la réutiliser." },
} as const;

export default function SavedPlaces({ language, pickup, destination, onPickup, onDestination }: {
  language: Language; pickup: string; destination: string;
  onPickup: (value: string) => void; onDestination: (value: string) => void;
}) {
  const [places, setPlaces] = useState<Places>(EMPTY);
  const t = copy[language];

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<Places>;
      setPlaces({
        home: typeof parsed.home === "string" ? parsed.home.slice(0, 300) : "",
        work: typeof parsed.work === "string" ? parsed.work.slice(0, 300) : "",
        other: typeof parsed.other === "string" ? parsed.other.slice(0, 300) : "",
      });
    } catch { setPlaces(EMPTY); }
  }, []);

  function save(slot: Slot) {
    const value = pickup.trim();
    if (!value) return;
    const next = { ...places, [slot]: value };
    setPlaces(next);
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* Storage may be disabled. */ }
  }

  function remove(slot: Slot) {
    const next = { ...places, [slot]: "" };
    setPlaces(next);
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* Storage may be disabled. */ }
  }

  return (
    <section aria-label={t.title} className="mt-4 rounded-xl border border-[#F1BF00] bg-[#FFFDF5] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-extrabold text-[#AA151B]">{t.title}</p>
        <span className="text-[11px] text-[#625B5B]">{t.note}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {(["home", "work", "other"] as const).map((slot) => (
          <button key={slot} type="button" onClick={() => save(slot)} disabled={!pickup.trim()} className="rounded-lg border border-[#E8D9D4] bg-white px-3 py-2 text-xs font-bold text-[#AA151B] disabled:opacity-40">
            {t.save}: {t[slot]}
          </button>
        ))}
      </div>
      <div className="mt-2 space-y-2">
        {(["home", "work", "other"] as const).map((slot) => places[slot] ? (
          <div key={slot} className="flex flex-wrap items-center gap-2 rounded-lg bg-white p-2">
            <span className="min-w-16 text-xs font-extrabold">{t[slot]}</span>
            <span className="min-w-0 flex-1 truncate text-xs text-[#625B5B]" title={places[slot]}>{places[slot]}</span>
            <button type="button" onClick={() => onPickup(places[slot])} className="rounded-md bg-[#F1BF00] px-2 py-1.5 text-[11px] font-bold text-[#870F16]">{t.pickup}</button>
            <button type="button" onClick={() => onDestination(places[slot])} className="rounded-md border border-[#E8D9D4] px-2 py-1.5 text-[11px] font-bold text-[#AA151B]">{t.destination}</button>
            <button type="button" onClick={() => remove(slot)} aria-label={language === "ru" ? "Удалить адрес" : language === "fr" ? "Supprimer l’adresse" : language === "en" ? "Remove address" : "Eliminar dirección"} className="px-1 text-xs text-[#80551b]">×</button>
          </div>
        ) : null)}
      </div>
      {!places.home && !places.work && !places.other && <p className="mt-2 text-xs text-[#625B5B]">{t.empty}</p>}
    </section>
  );
}

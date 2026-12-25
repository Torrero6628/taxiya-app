"use client";

import { useCallback, useEffect, useState } from "react";
import { useAdminText } from "@/lib/admin-text";
import { getTaxiyaSession } from "@/lib/taxiya-session";

type Fare = { id: string; at: string; driver: string; route: string; payment: string | null; driver_cents: number | null; passenger_cents: number | null; photo: string | null; reviewed: boolean };
const euro = (cents: number | null) => cents === null ? "—" : (cents / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
/** Less than 50 cents apart is rounding, not cheating. */
const differs = (fare: Fare) => fare.passenger_cents !== null && fare.driver_cents !== null && Math.abs(fare.passenger_cents - fare.driver_cents) >= 50;

export default function AdminFaresPage() {
  const A = useAdminText();
  const [fares, setFares] = useState<Fare[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    try {
      const session = await getTaxiyaSession();
      const response = session ? await fetch("/api/admin/fare-checks", { headers: { Authorization: "Bearer " + session.access_token }, cache: "no-store" }) : null;
      const result = await response?.json().catch(() => null) as { fares?: Fare[] } | null;
      if (!response?.ok || !result?.fares) throw new Error();
      setFares(result.fares); setMessage("");
    } catch { setMessage("No se pudieron cargar los importes. Entra como administrador."); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);
  async function reviewed(id: string) {
    const session = await getTaxiyaSession();
    if (!session) return;
    await fetch("/api/admin/fare-checks", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ trip_id: id }) }).catch(() => null);
    await load();
  }
  const sorted = [...fares].sort((a, b) => Number(differs(b) && !b.reviewed) - Number(differs(a) && !a.reviewed));
  return (
    <main className="min-h-screen bg-[#F6F7F9] px-4 py-6 text-[#14151A]"><div className="mx-auto max-w-5xl">
      <h1 className="text-3xl font-black">{A("Importes de los viajes")}</h1>
      <p className="mt-1 text-[16px] text-[#5B5F6B]">{A("Lo que puso el taxista y lo que puso el pasajero. En rojo, si no coincide.")}</p>
      {loading && <p className="mt-6">{A("Cargando…")}</p>}
      {message && <p role="alert" className="mt-6 rounded-xl bg-[#fff4e5] p-4 font-semibold">{A(message)}</p>}
      {!loading && !message && fares.length === 0 && <p className="mt-6 rounded-xl bg-white p-5 font-semibold">{A("Todavía no hay viajes terminados.")}</p>}
      <div className="mt-5 space-y-3">{sorted.map((fare) => {
        const bad = differs(fare);
        return <article key={fare.id} className={"flex flex-wrap items-center gap-4 rounded-2xl border-2 bg-white p-4 " + (bad && !fare.reviewed ? "border-[#E2001A]" : "border-[#EEF0F3]")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {fare.photo ? <a href={fare.photo} target="_blank" rel="noopener noreferrer"><img src={fare.photo} alt={A("Foto del taxímetro")} className="h-24 w-24 rounded-xl object-cover" /></a> : <span className="grid h-24 w-24 place-items-center rounded-xl bg-[#F1F2F5] p-2 text-center text-xs font-bold text-[#5B5F6B]">{A("Sin foto")}</span>}
          <div className="min-w-[200px] flex-1">
            <p className="font-extrabold">{fare.driver}</p>
            <p className="text-sm">{fare.route}</p>
            <p className="text-xs text-[#5B5F6B]">{new Date(fare.at).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" })} · {fare.payment === "in_car_cash" ? A("Efectivo") : A("Tarjeta")}</p>
          </div>
          <div className="text-right">
            <p className="text-sm">{A("Taxista")}: <b className="text-lg">{euro(fare.driver_cents)}</b></p>
            <p className="text-sm">{A("Pasajero")}: <b className={"text-lg " + (bad ? "text-[#E2001A]" : "")}>{euro(fare.passenger_cents)}</b></p>
            {bad && (fare.reviewed ? <p className="text-sm font-bold text-[#138A36]">✓ {A("Revisado")}</p> : <button type="button" onClick={() => void reviewed(fare.id)} className="mt-1 min-h-[44px] rounded-xl bg-[#E2001A] px-4 text-sm font-extrabold text-white">{A("Marcar como revisado")}</button>)}
          </div>
        </article>;
      })}</div>
    </div></main>
  );
}

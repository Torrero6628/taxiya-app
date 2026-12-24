"use client";

import { useAdminText } from "@/lib/admin-text";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getTaxiyaSession } from "@/lib/taxiya-session";

type Counts = { total: number; day: number; week: number };
type Person = { full_name?: string | null; email?: string | null; phone?: string | null; role?: string | null; city?: string | null; created_at?: string };
type PendingVehicle = { id: string; make?: string | null; model?: string | null; plate_number?: string | null; service_type?: string | null; created_at?: string; profiles?: { full_name?: string | null; phone?: string | null; email?: string | null } | null };
type Stats = {
  passengers: Counts; drivers: Counts;
  vehicles: { pending: number; approved: number };
  trips: { completed: number; week: number; open: number };
  commission_cents: { week: number; month: number };
  cities: { city: string; passengers: number; drivers: number }[];
  latest: Person[]; pending_vehicles: PendingVehicle[]; generated_at: string;
};

const euro = (cents: number) => (Number(cents || 0) / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
const date = (value?: string) => value ? new Date(value).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" }) : "—";
const roleName = (role?: string | null) => role === "driver" ? "Conductor" : role === "passenger" ? "Pasajero" : role || "—";

function Card({ title, value, note, accent }: { title: string; value: string | number; note?: string; accent?: boolean }) {
  return <div className={`rounded-2xl border p-5 ${accent ? "border-[#E2001A] bg-[#fff4e5]" : "border-[#E8D9D4] bg-white"}`}>
    <p className="text-xs font-bold uppercase tracking-wider text-[#625B5B]">{title}</p>
    <p className="mt-2 text-3xl font-extrabold text-[#28191A]">{value}</p>
    {note && <p className="mt-1 text-sm text-[#625B5B]">{note}</p>}
  </div>;
}

export default function AdminStatsPage() {
  const A = useAdminText();
  const [stats, setStats] = useState<Stats | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const [mailResult, setMailResult] = useState("");
  const testMail = useCallback(async () => {
    setMailResult("Enviando…");
    try {
      const session = await getTaxiyaSession();
      if (!session) throw new Error("Inicia sesión como administrador.");
      const response = await fetch("/api/admin/test-email", { method: "POST", headers: { Authorization: "Bearer " + session.access_token }, cache: "no-store" });
      const result = await response.json().catch(() => ({})) as { sent?: boolean; error?: string };
      setMailResult(result.sent ? "Correo enviado. Revisa tu bandeja (y Spam)." : "No enviado: " + (result.error || response.status));
    } catch (error) { setMailResult(error instanceof Error ? error.message : "Error"); }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setMessage("");
    try {
      const session = await getTaxiyaSession();
      if (!session) throw new Error("Inicia sesión como administrador.");
      const response = await fetch("/api/admin/stats", { headers: { Authorization: "Bearer " + session.access_token }, cache: "no-store" });
      const result = await response.json().catch(() => ({})) as Stats & { error?: string };
      if (!response.ok) throw new Error(result.error || "No se pudieron cargar las estadísticas.");
      setStats(result);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => { void load(); }, 0);
    const timer = window.setInterval(() => { void load(); }, 60_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);

  return <main className="min-h-screen bg-[#FAF7F5] px-5 py-8 text-[#28191A]">
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#E2001A]">{A("TAXIYA · Administración")}</p>
          <h1 className="mt-1 text-3xl font-extrabold">{A("Estadísticas")}</h1>
          <p className="mt-1 text-sm text-[#625B5B]">{A("Se actualiza solo cada minuto. Visitas de la web: Vercel → Analytics.")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/verification" className="rounded-xl bg-[#E2001A] px-4 py-2 text-sm font-bold text-white">{A("Verificar conductores")}</Link>
          <Link href="/admin/drivers" className="rounded-xl border border-[#E8D9D4] bg-white px-4 py-2 text-sm font-bold text-[#E2001A]">{A("Conductores")}</Link>
          <Link href="/admin/payments" className="rounded-xl border border-[#E8D9D4] bg-white px-4 py-2 text-sm font-bold text-[#E2001A]">{A("Pagos")}</Link>
          <Link href="/admin/associations" className="rounded-xl border border-[#E8D9D4] bg-white px-4 py-2 text-sm font-bold text-[#E2001A]">{A("Asociaciones")}</Link>
          <button type="button" onClick={() => void testMail()} className="rounded-xl border border-[#E8D9D4] bg-white px-4 py-2 text-sm font-bold text-[#28191A]">{A("Correo de prueba")}</button>
          <button type="button" onClick={() => void load()} disabled={loading} className="rounded-xl border border-[#E8D9D4] bg-white px-4 py-2 text-sm font-bold text-[#28191A] disabled:opacity-60">{loading ? A("Cargando…") : A("Actualizar")}</button>
        </div>
      </div>

      {mailResult && <p role="status" className="mt-4 rounded-xl bg-white p-4 text-sm font-semibold text-[#28191A] ring-1 ring-[#E8D9D4]">{A(mailResult)}</p>}
      {message && <p role="status" className="mt-6 rounded-xl bg-[#fff4e5] p-4 text-sm text-[#80551b]">{A(message)} {message.includes("Inicia sesión") && <Link href="/login" className="font-bold text-[#E2001A] underline">{A("Entrar")}</Link>}</p>}

      {stats && <>
        {stats.vehicles.pending > 0 && <Link href="/admin/verification" className="mt-6 block rounded-2xl bg-[#E2001A] p-5 text-white">
          <p className="text-lg font-extrabold">{A("Pendientes de revisión")}: {stats.vehicles.pending}</p>
          <p className="mt-1 text-sm text-[#FFE7A8]">{A("Pulsa para revisar los documentos y aprobar el vehículo →")}</p>
        </Link>}

        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Card title={A("Pasajeros")} value={stats.passengers.total} note={`${A("Hoy")} +${stats.passengers.day} · ${A("7 días")} +${stats.passengers.week}`} />
          <Card title={A("Conductores")} value={stats.drivers.total} note={`${A("Hoy")} +${stats.drivers.day} · ${A("7 días")} +${stats.drivers.week}`} />
          <Card title={A("Pendientes de revisión")} value={stats.vehicles.pending} note={`${A("Aprobados")}: ${stats.vehicles.approved}`} accent={stats.vehicles.pending > 0} />
          <Card title={A("Viajes en curso")} value={stats.trips.open} note={`${A("Completados")}: ${stats.trips.completed} · ${A("7 días")}: ${stats.trips.week}`} />
          <Card title={A("Comisión 7 días")} value={euro(stats.commission_cents.week)} />
          <Card title={A("Comisión 30 días")} value={euro(stats.commission_cents.month)} />
        </div>

        {stats.pending_vehicles.length > 0 && <section className="mt-8 rounded-2xl border border-[#E8D9D4] bg-white p-5">
          <h2 className="text-lg font-extrabold">{A("Vehículos pendientes")}</h2>
          <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase text-[#625B5B]"><tr><th className="py-2">{A("Conductor")}</th><th>{A("Contacto")}</th><th>{A("Vehículo")}</th><th>{A("Matrícula")}</th><th>{A("Tipo")}</th><th>{A("Registrado")}</th></tr></thead>
            <tbody>{stats.pending_vehicles.map((vehicle) => <tr key={vehicle.id} className="border-t border-[#F0E6E2]">
              <td className="py-2 font-bold">{vehicle.profiles?.full_name || "—"}</td>
              <td>{vehicle.profiles?.phone || "—"}<br /><span className="text-xs text-[#625B5B]">{vehicle.profiles?.email || ""}</span></td>
              <td>{[vehicle.make, vehicle.model].filter(Boolean).join(" ") || "—"}</td>
              <td>{vehicle.plate_number || "—"}</td>
              <td>{vehicle.service_type === "vtc" ? "VTC" : "Taxi"}</td>
              <td>{date(vehicle.created_at)}</td>
            </tr>)}</tbody>
          </table></div>
        </section>}

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-[#E8D9D4] bg-white p-5">
            <h2 className="text-lg font-extrabold">{A("Últimos registros")}</h2>
            <ul className="mt-3 divide-y divide-[#F0E6E2] text-sm">{stats.latest.map((person, index) => <li key={index} className="py-2">
              <span className="font-bold">{person.full_name || "—"}</span> · {A(roleName(person.role))} · {person.city || "—"}
              <br /><span className="text-xs text-[#625B5B]">{person.email || ""} {person.phone ? "· " + person.phone : ""} · {date(person.created_at)}</span>
            </li>)}</ul>
          </section>
          <section className="rounded-2xl border border-[#E8D9D4] bg-white p-5">
            <h2 className="text-lg font-extrabold">{A("Por ciudad")}</h2>
            <table className="mt-3 w-full text-left text-sm">
              <thead className="text-xs uppercase text-[#625B5B]"><tr><th className="py-2">{A("Ciudad")}</th><th>{A("Pasajeros")}</th><th>{A("Conductores")}</th></tr></thead>
              <tbody>{stats.cities.map((row) => <tr key={row.city} className="border-t border-[#F0E6E2]"><td className="py-2">{row.city}</td><td>{row.passengers}</td><td>{row.drivers}</td></tr>)}</tbody>
            </table>
          </section>
        </div>
        <p className="mt-6 text-xs text-[#625B5B]">{A("Datos de")} {date(stats.generated_at)}</p>
      </>}
    </div>
  </main>;
}

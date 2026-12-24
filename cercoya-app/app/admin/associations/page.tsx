"use client";

import { useAdminText } from "@/lib/admin-text";
import { useCallback, useEffect, useState } from "react";
import { getTaxiyaSession } from "@/lib/taxiya-session";

type Association = {
  id: string; name: string; zone: string | null; contact_name: string | null; contact_phone: string | null;
  share_bps: number; active: boolean; members: number; trips: number; owed_cents: number; paid_cents: number;
};
type Member = { driver_id: string; association_id: string; joined_at: string; profiles?: { full_name?: string | null; phone?: string | null } | null };

const euro = (cents: number) => (Number(cents) / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" });

export default function AdminAssociationsPage() {
  const A = useAdminText();
  const [associations, setAssociations] = useState<Association[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", zone: "", contact_name: "", contact_phone: "", share: "1" });
  const [emails, setEmails] = useState<Record<string, string>>({});

  const call = useCallback(async (method: "GET" | "POST", payload?: Record<string, unknown>) => {
    const session = await getTaxiyaSession();
    if (!session) throw new Error("Inicia sesión como administrador.");
    const response = await fetch("/api/admin/associations", {
      method,
      headers: { Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
      body: payload ? JSON.stringify(payload) : undefined,
      cache: "no-store",
    });
    const result = await response.json().catch(() => ({})) as { error?: string; associations?: Association[]; members?: Member[]; paid_cents?: number };
    if (!response.ok) throw new Error(result.error || "Error");
    return result;
  }, []);

  const load = useCallback(async () => {
    try {
      const result = await call("GET");
      setAssociations(result.associations || []);
      setMembers(result.members || []);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Error"); }
  }, [call]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load(); });
    return () => window.cancelAnimationFrame(frame);
  }, [load]);

  async function act(payload: Record<string, unknown>, done: string) {
    setBusy(true); setMessage("");
    try {
      const result = await call("POST", payload);
      setMessage(payload.action === "mark_paid" ? `${A(done)}: ${euro(result.paid_cents || 0)}` : done);
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Error"); }
    finally { setBusy(false); }
  }

  const share = Math.round(Number(form.share.replace(",", ".")) * 100);

  return (
    <main className="min-h-screen bg-[#FFFBF2] px-5 py-8 text-[#28191A]">
      <section className="mx-auto max-w-4xl rounded-[2rem] border border-[#F2E7E3] bg-white p-6 sm:p-9">
        <h1 className="mt-3 text-3xl font-black">{A("Asociaciones de taxi")}</h1>
        <p className="mt-2 text-sm text-[#625B5B]">{A("Cada asociación recibe una parte (por defecto 1 %) del precio de los viajes de sus conductores. Sale del 5 % de TAXIYA: el conductor sigue pagando solo el 5 %. El importe se acumula por viaje; al pagar a la asociación, márcalo como pagado.")}</p>
        {message && <p role="status" className="mt-4 rounded-xl bg-[#FFCC00]/30 p-3 text-sm font-bold">{A(message)}</p>}

        <h2 className="mt-8 text-lg font-black">{A("Nueva asociación")}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <input placeholder={A("Nombre (p. ej. Asociación Taxi Albir–l'Alfàs)")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-[#E8D9D4] px-3 py-2.5 sm:col-span-2" />
          <input placeholder={A("Zona")} value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} className="rounded-xl border border-[#E8D9D4] px-3 py-2.5" />
          <label className="flex items-center gap-2 text-sm font-bold">{A("Parte (%)")}<input inputMode="decimal" value={form.share} onChange={(e) => setForm({ ...form, share: e.target.value })} className="w-20 rounded-xl border border-[#E8D9D4] px-3 py-2.5" /></label>
          <input placeholder={A("Presidente / contacto")} value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} className="rounded-xl border border-[#E8D9D4] px-3 py-2.5" />
          <input placeholder={A("Teléfono")} value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} className="rounded-xl border border-[#E8D9D4] px-3 py-2.5" />
          <button type="button" disabled={busy || form.name.trim().length < 2 || !(share >= 0 && share <= 500)} onClick={() => void act({ action: "create", name: form.name, zone: form.zone, contact_name: form.contact_name, contact_phone: form.contact_phone, share_bps: share }, "Asociación creada")} className="rounded-xl bg-[#E2001A] px-4 py-3 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2">{A("Crear asociación")}</button>
        </div>

        <h2 className="mt-10 text-lg font-black">{A("Asociaciones")}</h2>
        {associations.length === 0 ? <p className="mt-3 text-sm text-[#625B5B]">{A("Todavía no hay asociaciones.")}</p> : (
          <ul className="mt-3 grid gap-4">{associations.map((a) => (
            <li key={a.id} className="rounded-2xl border border-[#F2E7E3] p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-lg font-black">{a.name}</p>
                <p className="text-sm text-[#625B5B]">{a.zone || "—"} · {(a.share_bps / 100).toLocaleString("es-ES")} %</p>
              </div>
              <p className="mt-1 text-sm text-[#625B5B]">{a.contact_name || ""} {a.contact_phone || ""}</p>
              <p className="mt-2 text-sm">{A("Conductores")}: <strong>{a.members}</strong> · {A("Viajes")}: <strong>{a.trips}</strong> · {A("Pendiente de pagar")}: <strong>{euro(a.owed_cents)}</strong> · {A("Pagado")}: {euro(a.paid_cents)}</p>
              <ul className="mt-2 grid gap-1 text-sm">{members.filter((m) => m.association_id === a.id).map((m) => (
                <li key={m.driver_id} className="flex justify-between gap-2 border-b border-[#F2E7E3] py-1">
                  <span>{m.profiles?.full_name || m.driver_id} {m.profiles?.phone ? "· " + m.profiles.phone : ""}</span>
                  <button type="button" disabled={busy} onClick={() => { if (window.confirm(A("¿Quitar este conductor de la asociación?"))) void act({ action: "remove_member", driver_id: m.driver_id }, "Conductor quitado"); }} className="text-xs font-bold text-[#E2001A]">{A("Quitar")}</button>
                </li>
              ))}</ul>
              <div className="mt-3 flex flex-wrap gap-2">
                <input type="email" placeholder={A("Email del conductor")} value={emails[a.id] || ""} onChange={(e) => setEmails({ ...emails, [a.id]: e.target.value })} className="min-w-0 flex-1 rounded-xl border border-[#E8D9D4] px-3 py-2" />
                <button type="button" disabled={busy || !(emails[a.id] || "").includes("@")} onClick={() => void act({ action: "add_member", association_id: a.id, email: emails[a.id] }, "Conductor añadido")} className="rounded-xl border-2 border-[#E2001A] px-3 py-2 text-sm font-bold text-[#E2001A] disabled:opacity-50">{A("Añadir conductor")}</button>
                <button type="button" disabled={busy || Number(a.owed_cents) <= 0} onClick={() => { if (window.confirm(`${A("Marcar como pagado")}: ${euro(a.owed_cents)} · ${a.name}?`)) void act({ action: "mark_paid", association_id: a.id }, "Marcado como pagado"); }} className="rounded-xl bg-[#28191A] px-3 py-2 text-sm font-bold text-white disabled:opacity-40">{A("Marcar como pagado")}</button>
              </div>
            </li>
          ))}</ul>
        )}
      </section>
    </main>
  );
}

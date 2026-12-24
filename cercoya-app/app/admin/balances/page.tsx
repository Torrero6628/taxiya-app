"use client";

import { useAdminText } from "@/lib/admin-text";
import { useCallback, useEffect, useState } from "react";
import { getTaxiyaSession } from "@/lib/taxiya-session";

type TopupRow = {
  id: string; driver_id: string; amount_cents: number; transfer_reference: string; status: "pending" | "confirmed" | "rejected";
  admin_note: string | null; created_at: string; processed_at: string | null; profiles?: { full_name?: string | null; phone?: string | null } | null;
};

const euro = (cents: number) => (cents / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" });

export default function AdminBalancesPage() {
  const A = useAdminText();
  const [rows, setRows] = useState<TopupRow[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const session = await getTaxiyaSession();
    if (!session) { setMessage("Inicia sesión como administrador."); return; }
    const response = await fetch("/api/admin/balance-topups", { headers: { Authorization: "Bearer " + session.access_token }, cache: "no-store" });
    const result = await response.json() as { requests?: TopupRow[]; error?: string };
    if (!response.ok) { setMessage(result.error || "No se pudo cargar."); return; }
    setRows(result.requests || []);
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load(); });
    return () => window.cancelAnimationFrame(frame);
  }, [load]);

  async function decide(row: TopupRow, approve: boolean) {
    const session = await getTaxiyaSession();
    if (!session) return;
    const note = approve ? "" : (window.prompt(A("Motivo del rechazo (opcional)")) || "");
    setBusy(row.id); setMessage("");
    try {
      const response = await fetch("/api/admin/balance-topups", {
        method: "POST",
        headers: { Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
        body: JSON.stringify({ request_id: row.id, approve, note }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Error");
      setMessage(approve ? "Recarga confirmada: el saldo del conductor se ha actualizado." : "Recarga rechazada.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Error"); }
    finally { setBusy(null); }
  }

  const pending = rows.filter((r) => r.status === "pending");
  const done = rows.filter((r) => r.status !== "pending");

  return (
    <main className="min-h-screen bg-[#FFFBF2] px-5 py-8 text-[#28191A]">
      <section className="mx-auto max-w-4xl rounded-[2rem] border border-[#F2E7E3] bg-white p-6 sm:p-9">
        <h1 className="mt-3 text-3xl font-black">{A("Saldos de comisión: recargas")}</h1>
        <p className="mt-2 text-sm text-[#625B5B]">{A("Confirma solo cuando la transferencia aparezca en la cuenta bancaria de TAXIYA. Al confirmar, el importe se suma al saldo del conductor; cada viaje descuenta el 5 %.")}</p>
        {message && <p role="status" className="mt-4 rounded-xl bg-[#FFCC00]/30 p-3 text-sm font-bold">{A(message)}</p>}
        <h2 className="mt-8 text-lg font-black">{A("Pendientes")} ({pending.length})</h2>
        {pending.length === 0 ? <p className="mt-2 text-sm text-[#625B5B]">{A("No hay recargas pendientes.")}</p> : (
          <ul className="mt-3 grid gap-3">{pending.map((r) => (
            <li key={r.id} className="rounded-2xl border border-[#E8D9D4] p-4">
              <p className="font-bold">{r.profiles?.full_name || r.driver_id.slice(0, 8)} · {euro(r.amount_cents)}</p>
              <p className="text-sm text-[#625B5B]">{A("Ref.")}: {r.transfer_reference} · {new Date(r.created_at).toLocaleString("es-ES")}{r.profiles?.phone ? " · " + r.profiles.phone : ""}</p>
              <div className="mt-3 flex gap-2">
                <button type="button" disabled={busy === r.id} onClick={() => void decide(r, true)} className="rounded-xl bg-[#E2001A] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{A("Confirmar")}</button>
                <button type="button" disabled={busy === r.id} onClick={() => void decide(r, false)} className="rounded-xl border border-[#E2001A] px-4 py-2 text-sm font-bold text-[#E2001A] disabled:opacity-50">{A("Rechazar")}</button>
              </div>
            </li>
          ))}</ul>
        )}
        <h2 className="mt-8 text-lg font-black">{A("Historial")}</h2>
        <ul className="mt-3 grid gap-2 text-sm">{done.map((r) => (
          <li key={r.id} className="flex flex-wrap justify-between gap-2 border-b border-[#F2E7E3] py-2">
            <span>{r.profiles?.full_name || r.driver_id.slice(0, 8)} · {r.transfer_reference}</span>
            <span className="font-bold">{euro(r.amount_cents)} · {r.status === "confirmed" ? A("confirmada") : A("rechazada")}</span>
          </li>
        ))}</ul>
      </section>
    </main>
  );
}

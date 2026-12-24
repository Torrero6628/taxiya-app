"use client";

import { useAdminText } from "@/lib/admin-text";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getTaxiyaSession } from "@/lib/taxiya-session";

type Req = { id: string; user_id: string; email_snapshot: string | null; status: string; requested_at: string; processed_at: string | null; note: string | null };

const statusText: Record<string, string> = { pending: "Pendiente", completed: "Completada", cancelled: "Cancelada", rejected: "Rechazada" };
const warningText: Record<string, string> = {
  STORAGE_FILES_NOT_REMOVED: "No se pudieron borrar los archivos de documentos. Bórralos desde Supabase Storage.",
  STRIPE_CUSTOMER_NOT_REMOVED: "No se pudo borrar el cliente en Stripe. Bórralo desde el panel de Stripe.",
  STRIPE_CONNECT_ACCOUNT_NEEDS_MANUAL_REVIEW: "El conductor tiene cuenta de Stripe Connect. Revisa saldo y ciérrala desde Stripe.",
  LOGIN_NOT_BLOCKED: "No se pudo bloquear el acceso. Bloquea al usuario desde Supabase Auth.",
};

export default function AccountDeletionsPage() {
  const A = useAdminText();
  const [token, setToken] = useState("");
  const [rows, setRows] = useState<Req[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState("");

  const load = useCallback(async (accessToken: string) => {
    const response = await fetch("/api/admin/account-deletions", { headers: { Authorization: "Bearer " + accessToken }, cache: "no-store" });
    const result = await response.json() as { requests?: Req[]; error?: string };
    if (!response.ok) throw new Error(result.error || "No se pudo cargar la lista.");
    setRows(result.requests || []);
  }, []);

  useEffect(() => {
    let active = true;
    void getTaxiyaSession().then(async (session) => {
      if (!active) return;
      if (!session) { setError("Inicia sesión como administrador."); setLoading(false); return; }
      setToken(session.access_token);
      try { await load(session.access_token); } catch (e) { if (active) setError(e instanceof Error ? e.message : "Error."); }
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [load]);

  async function act(action: "complete" | "reject", id: string) {
    setBusy(true); setError(""); setNotice(""); setConfirming("");
    try {
      const response = await fetch("/api/admin/account-deletions", {
        method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ action, request_id: id, note: notes[id] || "" }),
      });
      const result = await response.json() as { error?: string; warnings?: string[] };
      if (!response.ok) throw new Error(result.error || "No se pudo completar la acción.");
      const warnings = (result.warnings || []).map((w) => warningText[w] || w);
      setNotice(action === "complete" ? A("Cuenta anonimizada.") + (warnings.length ? " Pendiente a mano: " + warnings.join(" ") : "") : "Solicitud rechazada.");
      await load(token);
    } catch (e) { setError(e instanceof Error ? e.message : "Error."); }
    setBusy(false);
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-xl font-black text-[#171717]">{A("Solicitudes de eliminación de cuenta")}</h1>
        <Link href="/admin/verification" className="rounded-xl border border-[#E8D9D4] px-4 py-2 text-sm font-bold text-[#E2001A]">{A("Volver")}</Link>
      </div>
      <p className="mb-4 text-sm text-[#555]">{A("Se anonimiza el perfil y se borran documentos y direcciones guardadas. Viajes, pagos y valoraciones se conservan sin datos personales por obligación contable. Plazo máximo: 30 días.")}</p>
      {error ? <p className="mb-3 rounded-xl bg-[#FDECEC] p-3 text-sm font-semibold text-[#E2001A]">{A(error)}</p> : null}
      {notice ? <p className="mb-3 rounded-xl bg-[#FFF7D6] p-3 text-sm font-semibold text-[#171717]">{A(notice)}</p> : null}
      {loading ? <p className="text-sm">{A("Cargando…")}</p> : rows.length === 0 ? <p className="text-sm text-[#555]">{A("No hay solicitudes.")}</p> : (
        <ul className="grid gap-3">
          {rows.map((row) => (
            <li key={row.id} className="rounded-2xl border border-[#E5E5E5] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="break-all text-sm">{row.email_snapshot || row.user_id}</strong>
                <span className="rounded-full bg-[#F5F5F5] px-3 py-1 text-xs font-bold">{A(statusText[row.status] || row.status)}</span>
              </div>
              <p className="mt-1 text-xs text-[#666]">{A("Solicitada")}: {new Date(row.requested_at).toLocaleString("es-ES")}{row.processed_at ? " · " + A("Procesada") + ": " + new Date(row.processed_at).toLocaleString("es-ES") : ""}</p>
              {row.note ? <p className="mt-1 text-xs text-[#666]">{A("Nota")}: {row.note}</p> : null}
              {row.status === "pending" ? (
                <div className="mt-3 grid gap-2">
                  <input value={notes[row.id] || ""} onChange={(e) => setNotes({ ...notes, [row.id]: e.target.value })} placeholder={A("Motivo (solo para rechazar)")} className="w-full rounded-xl border border-[#E5E5E5] px-3 py-2 text-sm" />
                  <div className="flex flex-wrap gap-2">
                    {confirming === row.id ? (
                      <button disabled={busy} onClick={() => void act("complete", row.id)} className="rounded-xl bg-[#E2001A] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{A("Confirmar: borrar datos (no se puede deshacer)")}</button>
                    ) : (
                      <button disabled={busy} onClick={() => setConfirming(row.id)} className="rounded-xl bg-[#E2001A] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{A("Completar eliminación")}</button>
                    )}
                    <button disabled={busy} onClick={() => void act("reject", row.id)} className="rounded-xl border border-[#E5E5E5] px-4 py-2 text-sm font-bold disabled:opacity-50">{A("Rechazar")}</button>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

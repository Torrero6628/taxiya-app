"use client";

import { useAdminText } from "@/lib/admin-text";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { getTaxiyaSession } from "@/lib/taxiya-session";

type Suspension = {
  id: string; driver_id: string; driver_name: string; reason: string; note: string | null;
  starts_at: string; ends_at: string | null; lifted_at: string | null; lift_note: string | null; created_at: string;
};

const reasons: Record<string, string> = {
  expired_documents: "Documentos caducados", complaints: "Quejas de pasajeros", fraud_suspicion: "Sospecha de fraude",
  admin_decision: "Decisión de la administración", other: "Otro motivo",
};

const field = "w-full rounded-xl border border-[#E5E5E5] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#E2001A]";

function statusOf(row: Suspension, now: number) {
  if (row.lifted_at) return "Levantada";
  if (row.ends_at && new Date(row.ends_at).getTime() <= now) return "Terminada";
  return "Activa";
}

export default function AdminDriversPage() {
  const A = useAdminText();
  const [token, setToken] = useState("");
  const [clock, setClock] = useState<number | null>(null);
  const [rows, setRows] = useState<Suspension[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [liftNotes, setLiftNotes] = useState<Record<string, string>>({});

  const load = useCallback(async (accessToken: string) => {
    const response = await fetch("/api/admin/driver-suspensions", { headers: { Authorization: "Bearer " + accessToken }, cache: "no-store" });
    const result = await response.json() as { suspensions?: Suspension[]; error?: string };
    if (!response.ok) throw new Error(result.error || "No se pudo cargar la lista.");
    setClock(Date.now());
    setRows(result.suspensions || []);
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

  async function call(body: Record<string, unknown>) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/driver-suspensions", {
        method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "No se pudo completar la acción.");
      await load(token);
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : "Error."); return false; }
    finally { setBusy(false); }
  }

  async function suspend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const endsAt = String(data.get("ends_at") || "");
    const ok = await call({
      action: "suspend", driver_id: String(data.get("driver_id") || "").trim(), reason: String(data.get("reason") || ""),
      note: String(data.get("note") || ""), ends_at: endsAt ? new Date(endsAt + "T23:59:59").toISOString() : null,
    });
    if (ok) { form.reset(); setNotice("Conductor desactivado. Sus vehículos han pasado a fuera de línea."); }
  }

  return (
    <main className="min-h-screen bg-[#FFFBF2] px-5 py-8 text-[#28191A]">
      <section className="mx-auto max-w-3xl rounded-[2rem] border border-[#F2E7E3] bg-white p-6 sm:p-9">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <nav className="flex gap-4 text-sm font-bold text-[#E2001A]">
            <Link href="/admin/verification" className="hover:underline">{A("Verificación")}</Link>
            <Link href="/admin/support" className="hover:underline">{A("Soporte")}</Link>
          </nav>
        </header>
        <h1 className="text-2xl font-black">{A("Conductores: desactivar y reactivar")}</h1>
        <p className="mt-2 text-sm text-[#625B5B]">{A("Al desactivar, sus vehículos pasan a fuera de línea y no puede volver a conectarse hasta que lo reactives. El ID del conductor se ve en la pantalla de Verificación.")}</p>

        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{A(error)}</p>}
        {notice && <p role="status" className="mt-4 rounded-xl bg-[#FFCC00]/30 p-3 text-sm">{A(notice)}</p>}

        <form onSubmit={suspend} className="mt-6 grid gap-3 rounded-2xl border border-[#F2E7E3] p-4">
          <label className="text-sm font-bold">{A("ID del conductor")}<input name="driver_id" required pattern="[0-9a-fA-F\-]{36}" className={field + " mt-1 font-mono"} /></label>
          <label className="text-sm font-bold">{A("Motivo")}
            <select name="reason" required className={field + " mt-1"}>{Object.entries(reasons).map(([value, label]) => <option key={value} value={value}>{A(label)}</option>)}</select>
          </label>
          <label className="text-sm font-bold">{A("Hasta (opcional)")}<input name="ends_at" type="date" min={clock === null ? undefined : new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(clock)} className={field + " mt-1"} /></label>
          <label className="text-sm font-bold">{A("Nota interna (opcional)")}<textarea name="note" maxLength={1000} rows={2} className={field + " mt-1"} /></label>
          <button disabled={busy || !token} className="rounded-full bg-[#E2001A] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{A("Desactivar conductor")}</button>
        </form>

        <h2 className="mt-8 text-lg font-black">{A("Historial")}</h2>
        {loading ? <p className="mt-3 text-sm">{A("Cargando…")}</p> : rows.length === 0 ? <p className="mt-3 text-sm text-[#625B5B]">{A("No hay desactivaciones.")}</p> : (
          <ul className="mt-3 grid gap-3">
            {rows.map((row) => {
              const status = statusOf(row, clock ?? 0);
              return (
                <li key={row.id} className="rounded-2xl border border-[#F2E7E3] p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>{row.driver_name || A("Conductor")} <span className="font-mono text-xs font-normal text-[#625B5B]">{row.driver_id}</span></strong>
                    <span className={status === "Activa" ? "rounded-full bg-[#E2001A] px-3 py-1 text-xs font-bold text-white" : "rounded-full bg-[#F2E7E3] px-3 py-1 text-xs font-bold"}>{A(status)}</span>
                  </div>
                  <p className="mt-2">{A(reasons[row.reason] || row.reason)}{row.note ? " · " + row.note : ""}</p>
                  <p className="mt-1 text-xs text-[#625B5B]">{A("Desde")} {new Date(row.starts_at).toLocaleString("es-ES")}{row.ends_at ? " → " + new Date(row.ends_at).toLocaleDateString("es-ES") : ""}</p>
                  {row.lifted_at && <p className="mt-1 text-xs text-[#625B5B]">{A("Levantada")} {new Date(row.lifted_at).toLocaleString("es-ES")}: {row.lift_note}</p>}
                  {status === "Activa" && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <input aria-label={A("Motivo de la reactivación")} placeholder={A("Motivo de la reactivación")} value={liftNotes[row.id] || ""} onChange={(event) => setLiftNotes((current) => ({ ...current, [row.id]: event.target.value }))} className={field + " min-w-0 flex-1"} />
                      <button disabled={busy} onClick={() => void call({ action: "lift", suspension_id: row.id, lift_note: liftNotes[row.id] || "" })} className="rounded-full border border-[#E2001A] px-4 py-2 text-sm font-bold text-[#E2001A] disabled:opacity-60">{A("Reactivar")}</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}

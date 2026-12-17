"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type RequestRow = {
  id: string;
  sender_id: string;
  sender_role: "passenger" | "driver";
  category: "question" | "complaint" | "suggestion" | "technical";
  subject: string;
  message: string;
  status: "pending" | "in_review" | "resolved" | "closed";
  admin_response: string | null;
  created_at: string;
};

const field = "w-full rounded-xl border border-[#E5E5E5] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#AA151B]";

export default function AdminSupportPage() {
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetch("/api/admin/support", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as { requests?: RequestRow[]; error?: string };
        if (!response.ok) {
          if (response.status === 401 || response.status === 403) setDenied(true);
          else throw new Error(result.error || "No se pudieron cargar las solicitudes.");
          return;
        }
        if (active) setRows(result.requests || []);
      })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : "Error al cargar las solicitudes."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function saveResponse(event: FormEvent<HTMLFormElement>, row: RequestRow) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const admin_response = String(data.get("admin_response") || "").trim();
    const status = String(data.get("status") || "");
    if (admin_response.length > 4000 || !["pending","in_review","resolved","closed"].includes(status)) {
      setError("Comprueba la respuesta y el estado."); return;
    }
    setBusy(row.id); setError("");
    try {
      const response = await fetch("/api/admin/support", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, admin_response: admin_response || null, status }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "No se pudo guardar la respuesta.");
      setRows((current) => current.map((item) => item.id === row.id ? { ...item, admin_response:admin_response || null, status:status as RequestRow["status"] } : item));
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo guardar la respuesta."); }
    finally { setBusy(null); }
  }

  return (
    <main className="min-h-screen bg-white px-5 py-8 text-[#28191A] sm:py-14">
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-10 h-2 bg-[linear-gradient(to_right,#AA151B_0%,#AA151B_33.33%,#F1BF00_33.33%,#F1BF00_66.66%,#AA151B_66.66%,#AA151B_100%)]" />
      <div className="mx-auto max-w-4xl">
        <header className="mb-7 flex items-center justify-between gap-4">
          <Link href="/" className="text-lg font-black tracking-[0.17em] text-[#AA151B]">TAXIYA.ES</Link>
          <span className="text-xs font-extrabold uppercase tracking-wide text-[#625B5B]">Administración</span>
        </header>
        <section className="rounded-[2rem] border border-[#E5E5E5] p-6 shadow-[0_24px_70px_-35px_rgba(135,15,22,0.16)] sm:p-9">
          <h1 className="text-3xl font-black">Bandeja de atención</h1>
          <p className="mt-2 text-sm text-[#625B5B]">Solicitudes privadas de pasajeros y conductores.</p>
          {loading && <p className="mt-6 text-sm text-[#625B5B]">Cargando…</p>}
          {denied && !loading && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800">Acceso restringido. Esta sección es solo para administración.</p>}
          {error && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
          {!loading && !denied && rows.length === 0 && <p className="mt-6 text-sm text-[#625B5B]">No hay solicitudes pendientes ni históricas.</p>}
          <div className="mt-6 space-y-4">
            {rows.map((row) => <article key={row.id} className="rounded-2xl border border-[#E5E5E5] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-extrabold">{row.subject}</h2>
                <span className="rounded-full bg-[#F1BF00] px-3 py-1 text-xs font-bold">{row.status}</span>
              </div>
              <p className="mt-2 text-xs font-bold uppercase tracking-wide text-[#AA151B]">{row.sender_role} · {row.category} · {new Date(row.created_at).toLocaleString("es-ES")}</p>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{row.message}</p>
              <p className="mt-2 break-all text-xs text-[#8A8080]">ID: {row.sender_id}</p>
              <form className="mt-4 space-y-3 border-t border-[#E5E5E5] pt-4" onSubmit={(event) => void saveResponse(event, row)}>
                <label className="block text-sm font-bold">Respuesta de administración
                  <textarea name="admin_response" defaultValue={row.admin_response || ""} maxLength={4000} rows={3} className={field + " mt-2"} />
                </label>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <label className="block text-sm font-bold">Estado
                    <select name="status" defaultValue={row.status} className={field + " mt-2"}>
                      <option value="pending">Pendiente</option><option value="in_review">En revisión</option><option value="resolved">Resuelto</option><option value="closed">Cerrado</option>
                    </select>
                  </label>
                  <button disabled={busy === row.id} className="rounded-xl bg-[#AA151B] px-4 py-3 text-sm font-extrabold text-white disabled:opacity-60">{busy === row.id ? "Guardando…" : "Guardar respuesta"}</button>
                </div>
              </form>
            </article>)}
          </div>
        </section>
      </div>
    </main>
  );
}

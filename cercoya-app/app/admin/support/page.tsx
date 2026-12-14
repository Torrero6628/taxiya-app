"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { getTaxiyaSession } from "@/lib/taxiya-session";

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
  const [token, setToken] = useState("");
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getTaxiyaSession().then(async (session) => {
      if (!active) return;
      if (!session) { setDenied(true); setLoading(false); return; }
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !key) { setError("No se pudo conectar con Supabase."); setLoading(false); return; }
      const headers = { apikey:key, Authorization:"Bearer " + session.access_token };
      try {
        const profileResponse = await fetch(url + "/rest/v1/profiles?select=is_admin&id=eq." + encodeURIComponent(session.user_id) + "&limit=1", { headers, cache:"no-store" });
        if (!profileResponse.ok) throw new Error("No se pudo verificar el perfil.");
        const profiles = await profileResponse.json() as Array<{is_admin:boolean}>;
        if (profiles[0]?.is_admin !== true) { setDenied(true); return; }
        setToken(session.access_token);
        const response = await fetch(url + "/rest/v1/support_requests?select=id,sender_id,sender_role,category,subject,message,status,admin_response,created_at&order=created_at.desc&limit=200", { headers, cache:"no-store" });
        if (!response.ok) throw new Error("No se pudieron cargar las solicitudes.");
        setRows(await response.json() as RequestRow[]);
      } catch (e) { if (active) setError(e instanceof Error ? e.message : "Error al cargar las solicitudes."); }
      finally { if (active) setLoading(false); }
    }).catch(() => { if (active) { setError("No se pudo verificar la sesión."); setLoading(false); } });
    return () => { active = false; };
  }, []);

  async function saveResponse(event: FormEvent<HTMLFormElement>, row: RequestRow) {
    event.preventDefault();
    if (!token || busy) return;
    const data = new FormData(event.currentTarget);
    const admin_response = String(data.get("admin_response") || "").trim();
    const status = String(data.get("status") || "");
    if (admin_response.length > 4000 || !["pending","in_review","resolved","closed"].includes(status)) {
      setError("Comprueba la respuesta y el estado."); return;
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) { setError("No se pudo conectar con Supabase."); return; }
    setBusy(row.id); setError("");
    try {
      const response = await fetch(url + "/rest/v1/support_requests?id=eq." + encodeURIComponent(row.id), {
        method:"PATCH",
        headers:{ apikey:key, Authorization:"Bearer " + token, "Content-Type":"application/json", Prefer:"return=representation" },
        body:JSON.stringify({ admin_response:admin_response || null, status }),
        cache:"no-store",
      });
      if (!response.ok) throw new Error("No se pudo guardar la respuesta. Comprueba los permisos de administración.");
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
          {!loading && !denied && token && rows.length === 0 && <p className="mt-6 text-sm text-[#625B5B]">No hay solicitudes pendientes ni históricas.</p>}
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

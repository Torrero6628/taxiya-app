"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getTaxiyaSession } from "@/lib/taxiya-session";

type VerificationData = { vehicles?: Array<{ id: string }>; documents?: Array<{ id: string; review_status: string }> };
type PaymentsData = { payments?: Array<{ trip_id: string; amount_cents: number; currency: string }> };
type TaximeterData = { devices?: Array<{ id: string; is_active: boolean; active_trip_id: string | null }>; vehicles?: Array<{ id: string }> };
type PanelStatus = "loading" | "ready" | "error";

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-2xl border border-[#F0E2D9] bg-white p-5">
      <p className="text-sm font-semibold text-[#756462]">{label}</p>
      <p className="mt-2 text-3xl font-black tabular-nums text-[#28191A]">{value}</p>
      <p className="mt-1 text-xs text-[#756462]">{detail}</p>
    </div>
  );
}

function ModuleLink({ href, title, description, action }: { href: string; title: string; description: string; action: string }) {
  return (
    <Link href={href} className="group flex min-h-36 flex-col justify-between rounded-2xl border border-[#F0E2D9] bg-white p-5 transition hover:border-[#AA151B] hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#AA151B]">
      <div>
        <h2 className="text-lg font-extrabold text-[#28191A]">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-[#756462]">{description}</p>
      </div>
      <span className="mt-5 text-sm font-extrabold text-[#AA151B]">{action} →</span>
    </Link>
  );
}

export default function AdminDashboardPage() {
  const [status, setStatus] = useState<PanelStatus>("loading");
  const [message, setMessage] = useState("");
  const [metrics, setMetrics] = useState({ vehicles: "—", documents: "—", refunds: "—", taximeters: "—", activeTrips: "—" });

  const load = useCallback(async () => {
    setStatus("loading");
    setMessage("");
    try {
      const session = await getTaxiyaSession();
      if (!session?.access_token) {
        setStatus("error");
        setMessage("Inicia sesión con la cuenta administradora para consultar los datos.");
        return;
      }
      const headers = { Authorization: "Bearer " + session.access_token };
      const [verificationResponse, paymentsResponse, taximetersResponse] = await Promise.all([
        fetch("/api/admin/driver-verification", { headers, cache: "no-store" }),
        fetch("/api/admin/refunds", { headers, cache: "no-store" }),
        fetch("/api/admin/taximeter-devices", { headers, cache: "no-store" }),
      ]);
      const responses = [verificationResponse, paymentsResponse, taximetersResponse];
      if (responses.some((response) => response.status === 401 || response.status === 403)) {
        setStatus("error");
        setMessage("Acceso restringido. Comprueba que tu cuenta esté confirmada y figure en TAXIYA_ADMIN_EMAILS.");
        return;
      }
      if (responses.some((response) => !response.ok)) {
        const failed = responses.find((response) => !response.ok);
        throw new Error(failed?.status === 503
          ? "El panel de administración aún no está configurado en el servidor."
          : "No se pudieron cargar todos los módulos. Revisa la configuración y vuelve a actualizar.");
      }
      const [verification, payments, taximeters] = await Promise.all([
        verificationResponse.json() as Promise<VerificationData>,
        paymentsResponse.json() as Promise<PaymentsData>,
        taximetersResponse.json() as Promise<TaximeterData>,
      ]);
      const devices = taximeters.devices || [];
      setMetrics({
        vehicles: String(verification.vehicles?.length ?? 0),
        documents: String(verification.documents?.filter((item) => item.review_status === "pending").length ?? 0),
        refunds: String(payments.payments?.length ?? 0),
        taximeters: String(devices.filter((item) => item.is_active).length),
        activeTrips: String(devices.filter((item) => item.is_active && item.active_trip_id).length),
      });
      setStatus("ready");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "No se pudo cargar el centro de administración.");
    }
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load(); });
    return () => window.cancelAnimationFrame(frame);
  }, [load]);

  return (
    <main className="min-h-screen bg-[#FFFBF2] px-4 py-6 text-[#28191A] sm:px-6 sm:py-10">
      <section className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-5 shadow-sm sm:p-7">
          <div>
            <Link href="/" className="text-sm font-black tracking-[0.2em] text-[#AA151B]">TAXIYA</Link>
            <h1 className="mt-2 text-2xl font-black sm:text-3xl">Centro de administración</h1>
            <p className="mt-1 text-sm text-[#756462]">Control operativo · España</p>
          </div>
          <button type="button" onClick={() => void load()} disabled={status === "loading"} className="rounded-xl bg-[#AA151B] px-5 py-3 text-sm font-extrabold text-white disabled:opacity-50">
            {status === "loading" ? "Actualizando…" : "Actualizar datos"}
          </button>
        </header>

        {message && <p role="alert" className="mt-5 rounded-2xl border border-[#E8C7A5] bg-[#FFF4C2] p-4 text-sm text-[#870F16]">{message}</p>}

        <section className="mt-6">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-lg font-extrabold">Indicadores operativos</h2>
            <p className="text-xs text-[#756462]">{status === "ready" ? "Datos actuales de los módulos conectados" : status === "loading" ? "Consultando Supabase…" : "Datos no disponibles"}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Metric label="Vehículos pendientes" value={metrics.vehicles} detail="En cola de verificación" />
            <Metric label="Documentos pendientes" value={metrics.documents} detail="En cola de revisión" />
            <Metric label="Pagos reembolsables" value={metrics.refunds} detail="Pagos completos sin reembolso" />
            <Metric label="Taxímetros activos" value={metrics.taximeters} detail="Dispositivos registrados y activos" />
            <Metric label="Taxímetros en viaje" value={metrics.activeTrips} detail="Dispositivos asignados a un viaje activo" />
          </div>
          <p className="mt-3 text-xs leading-5 text-[#756462]">Los indicadores muestran únicamente los registros devueltos por las API administrativas conectadas. No representan las estadísticas globales de viajes ni los ingresos de TAXIYA.</p>
        </section>

        <section className="mt-8">
          <h2 className="mb-3 text-lg font-extrabold">Gestión de la plataforma</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <ModuleLink href="/admin/verification" title="Conductores y documentos" description="Revisión de identidad, licencias Taxi/VTC, documentos y autorización de vehículos." action="Abrir verificación" />
            <ModuleLink href="/admin/payments" title="Pagos y reembolsos" description="Consulta de viajes pagados y reembolsos completos mediante Stripe, incluidos los ajustes de transferencias." action="Abrir pagos" />
            <ModuleLink href="/admin/taximeters" title="Taxímetros" description="Registro de dispositivos, control de actividad y consulta de viajes asociados." action="Abrir taxímetros" />
          </div>
        </section>

        <footer className="mt-8 rounded-2xl border border-[#F0E2D9] bg-white p-5 text-xs leading-5 text-[#756462]">
          El acceso a los datos se protege mediante la validación del servidor de una cuenta de administrador confirmada. La gestión de territorios, idiomas, incidencias y valoraciones todavía no está conectada a este centro.
        </footer>
      </section>
    </main>
  );
}

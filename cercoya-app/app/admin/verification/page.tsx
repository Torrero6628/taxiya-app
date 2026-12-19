"use client";

import { getTaxiyaSession } from "@/lib/taxiya-session";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { StoredAuthorization } from "@/lib/vehicle-authorization";

type Vehicle = { id: string; driver_id: string; service_type: "taxi" | "vtc"; make: string; model: string; plate_number: string; permit_reference: string; service_province: string; verification_status: string };
type Document = { id: string; owner_id: string; vehicle_id: string; document_type: string; review_status: "pending" | "approved" | "rejected"; review_notes: string | null; created_at: string; signed_url: string | null; issued_on: string | null; expires_on: string | null; validity_type: "fixed" | "indefinite" };

const names: Record<string, string> = {
  driver_identity: "Documento de identidad",
  driving_license: "Permiso de conducir",
  taxi_license: "Licencia de taxi",
  vtc_authorization: "Autorización VTC",
  vehicle_registration: "Permiso de circulación",
  insurance: "Seguro del vehículo",
  itv: "ITV",
  dgt_driver_record: "Certificado DGT del conductor",
  holder_identity: "Identidad del titular de la licencia",
  holder_authorization: "Autorización del titular de la licencia",
  other: "Otro documento",
};

export default function AdminVerificationPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [authorizations, setAuthorizations] = useState<StoredAuthorization[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [localChecks, setLocalChecks] = useState<Record<string, boolean>>({});
  const [holderRelation, setHolderRelation] = useState<Record<string, string>>({});

  const getToken = useCallback(async () => {
    const session = await getTaxiyaSession();
    return session?.access_token || "";
  }, []);

  const load = useCallback(async () => {
    const token = await getToken();
    if (!token) { setMessage("Inicia sesión con la cuenta administradora."); setLoading(false); return; }
    try {
      const response = await fetch("/api/admin/driver-verification", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
      const result = await response.json() as { vehicles?: Vehicle[]; documents?: Document[]; authorizations?: StoredAuthorization[]; error?: string };
      if (!response.ok) throw new Error(result.error || "No se pudo cargar la cola de revisión.");
      setVehicles(result.vehicles || []);
      setDocuments(result.documents || []);
      setAuthorizations(result.authorizations || []);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Error de revisión.");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load(); });
    return () => window.cancelAnimationFrame(frame);
  }, [load]);

  async function review(action: "review_document" | "review_vehicle", id: string, decision: "approved" | "rejected", checklist?: { local_compliance_verified?: boolean }, notes = "", authorization?: Record<string, FormDataEntryValue>) {
    const token = await getToken();
    if (!token) { setMessage("Inicia sesión con la cuenta administradora."); return; }
    setBusy(id);
    setMessage("");
    try {
      const response = await fetch("/api/admin/driver-verification", {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify(action === "review_document"
          ? { action, document_id: id, decision, notes }
          : { action, vehicle_id: id, decision, checklist, notes, authorization }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "No se pudo guardar la revisión.");
      await load();
      setMessage("Revisión guardada.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo guardar la revisión.");
    } finally {
      setBusy(null);
    }
  }

  function rejectWithReason(action: "review_document" | "review_vehicle", id: string) {
    const notes = window.prompt("Indica el motivo del rechazo (obligatorio):");
    if (notes === null) return;
    if (notes.trim().length < 5) {
      setMessage("Escribe un motivo de rechazo de al menos 5 caracteres.");
      return;
    }
    void review(action, id, "rejected", undefined, notes.trim());
  }

  return (
    <main className="min-h-screen bg-[#FFFBF2] px-5 py-8 text-[#28191A] sm:py-14">
      <section className="mx-auto max-w-5xl rounded-[2rem] border border-[#F2E7E3] bg-white p-6 shadow-[0_24px_70px_-35px_rgba(13,54,46,0.28)] sm:p-9">
        <header className="mb-7 flex items-center justify-between gap-4">
          <Link href="/" className="text-lg font-black tracking-[0.17em] text-[#AA151B]">TAXIYA · ADMIN</Link>
          <Link href="/admin/stats" className="rounded-xl border border-[#E8D9D4] px-4 py-2 text-sm font-bold text-[#AA151B]">Estadísticas</Link>
          <Link href="/admin/taximeters" className="rounded-xl border border-[#E8D9D4] px-4 py-2 text-sm font-bold text-[#AA151B]">Taxímetros</Link>
          <Link href="/admin/payments" className="rounded-xl border border-[#E8D9D4] px-4 py-2 text-sm font-bold text-[#AA151B]">Pagos</Link>
          <Link href="/admin/drivers" className="rounded-xl border border-[#E8D9D4] px-4 py-2 text-sm font-bold text-[#AA151B]">Conductores</Link>
          <Link href="/admin/account-deletions" className="rounded-xl border border-[#E8D9D4] px-4 py-2 text-sm font-bold text-[#AA151B]">Eliminaciones</Link>
          <button type="button" onClick={() => void load()} disabled={loading} className="rounded-xl border border-[#E8D9D4] px-4 py-2 text-sm font-bold text-[#AA151B]">Actualizar</button>
        </header>
        <h1 className="text-3xl font-black tracking-tight">Verificación de conductores y vehículos</h1>
        <p className="mt-2 text-sm leading-6 text-[#64766f]">Revisa los documentos privados. Un vehículo solo puede activarse después de aprobar el permiso correspondiente a Taxi o VTC.</p>
        {message && <p role="status" className="mt-5 rounded-xl bg-[#FFF4C2] p-4 text-sm text-[#870F16]">{message}</p>}
        {loading ? <p className="mt-7 text-sm">Cargando solicitudes…</p> : vehicles.length === 0 ? <p className="mt-7 rounded-xl border border-[#E8D9D4] p-5 text-sm">No hay vehículos pendientes de revisión.</p> : <div className="mt-7 space-y-6">
          {vehicles.map((vehicle) => {
            const vehicleDocs = documents.filter((document) => document.vehicle_id === vehicle.id);
            const permitType = vehicle.service_type === "taxi" ? "taxi_license" : "vtc_authorization";
            const permit = authorizations.find((item) => item.vehicle_id === vehicle.id);
            const permitScans = vehicleDocs.filter((document) => document.document_type === permitType && document.review_status === "approved" && document.owner_id === vehicle.driver_id && document.signed_url);
            const formId = "official-permit-" + vehicle.id;
            const formField = "mt-1 w-full rounded-lg border border-[#E8D9D4] bg-white p-2 text-sm";
            const requiredTypes = ["driver_identity", "driving_license", "dgt_driver_record", permitType, "vehicle_registration", "insurance", "itv", ...(holderRelation[vehicle.id] === "other" ? ["holder_identity", "holder_authorization"] : [])];
            const missingTypes = requiredTypes.filter((type) => !vehicleDocs.some((document) => document.document_type === type && document.review_status === "approved"));
            const documentsComplete = missingTypes.length === 0;
            const localComplianceVerified = localChecks[vehicle.id] === true;
            return <article key={vehicle.id} className="rounded-2xl border border-[#E8D9D4] p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="rounded-full bg-[#FFF4C2] px-3 py-1 text-xs font-extrabold text-[#870F16]">{vehicle.service_type.toUpperCase()}</span>
                  <h2 className="mt-3 text-xl font-black">{vehicle.make} {vehicle.model} · {vehicle.plate_number}</h2>
                  <p className="mt-1 text-sm text-[#64766f]">Provincia: {vehicle.service_province} · Permiso declarado: {vehicle.permit_reference || "—"}</p>
                  <p className="mt-1 text-xs text-[#64766f]">Autorización oficial: {permit?.review_status || "Pendiente"}{permit ? " · " + permit.organismo_emisor + " · " + (permit.fecha_caducidad || "Sin caducidad") : ""}</p>
                  <p className="mt-1 text-xs text-[#8B7774]">ID del conductor: {vehicle.driver_id}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="submit" form={formId} disabled={busy === vehicle.id || !documentsComplete || !localComplianceVerified || permitScans.length === 0 || !holderRelation[vehicle.id]} className="rounded-xl bg-[#AA151B] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40">Aprobar vehículo</button>
                  <button type="button" disabled={busy === vehicle.id} onClick={() => rejectWithReason("review_vehicle", vehicle.id)} className="rounded-xl border border-[#AA151B] px-4 py-2.5 text-sm font-bold text-[#AA151B] disabled:opacity-40">Rechazar</button>
                </div>
              </div>
              {!documentsComplete && <p className="mt-3 text-xs font-semibold text-[#870F16]">Documentos pendientes de aprobar: {missingTypes.join(", ")}.</p>}
              <label className="mt-4 flex items-start gap-3 text-xs leading-5 text-[#64766f]">
                <input type="checkbox" checked={localComplianceVerified} onChange={(event) => setLocalChecks((current) => ({ ...current, [vehicle.id]: event.target.checked }))} className="mt-1" />
                He comprobado los requisitos legales y territoriales adicionales aplicables a esta licencia en la provincia indicada.
              </label>
              <form id={formId} className="mt-5 rounded-xl border border-[#E8D9D4] p-4" onSubmit={(event) => {
                event.preventDefault();
                if (!localComplianceVerified || !documentsComplete || busy === vehicle.id) return;
                void review("review_vehicle", vehicle.id, "approved", { local_compliance_verified: true }, "", Object.fromEntries(new FormData(event.currentTarget)));
              }}>
                <h3 className="text-sm font-extrabold">Autorización oficial Taxi/VTC</h3>
                <p className="mt-1 text-xs text-[#64766f]">Transcribe los datos del permiso oficial aprobado. Verifica el titular en el documento, no en la declaración del conductor.</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-bold sm:col-span-2">Documento oficial aprobado
                    <select className={formField} name="document_id" required defaultValue={permit?.document_id || ""}>
                      <option value="" disabled>Seleccionar documento</option>
                      {permitScans.map((document) => <option key={document.id} value={document.id}>{names[document.document_type]} · {document.validity_type === "indefinite" ? "Sin caducidad" : document.expires_on || "Sin fecha"} · {new Date(document.created_at).toLocaleDateString("es-ES")}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-bold">Número oficial<input name="numero_autorizacion" className={formField} defaultValue={permit?.numero_autorizacion || vehicle.permit_reference || ""} maxLength={160} required /></label>
                  <label className="text-xs font-bold">Organismo emisor<input name="organismo_emisor" className={formField} defaultValue={permit?.organismo_emisor || ""} maxLength={200} required /></label>
                  <label className="text-xs font-bold">Municipio<input name="municipio" className={formField} defaultValue={permit?.municipio || ""} maxLength={120} required /></label>
                  <label className="text-xs font-bold">Provincia<input name="provincia" className={formField} defaultValue={permit?.provincia || vehicle.service_province || ""} maxLength={120} required /></label>
                  <label className="text-xs font-bold">Comunidad autónoma<input name="comunidad_autonoma" className={formField} defaultValue={permit?.comunidad_autonoma || ""} maxLength={120} required /></label>
                  <label className="text-xs font-bold">Fecha de expedición<input name="fecha_expedicion" className={formField} type="date" defaultValue={permit?.fecha_expedicion || ""} required /></label>
                  <label className="text-xs font-bold">Vigencia<select name="validity_type" className={formField} required defaultValue={permit?.validity_type || ""}><option value="" disabled>Seleccionar</option><option value="fixed">Con fecha de caducidad</option><option value="indefinite">Sin caducidad</option></select></label>
                  <label className="text-xs font-bold">Fecha de caducidad (vacía solo si indefinida)<input name="fecha_caducidad" className={formField} type="date" defaultValue={permit?.fecha_caducidad || ""} /></label>
                  <label className="text-xs font-bold">Nombre del titular según documento<input name="holder_name" className={formField} maxLength={200} required /></label>
                  <label className="text-xs font-bold">Titular verificado<select name="holder_relation" className={formField} value={holderRelation[vehicle.id] || ""} onChange={(event) => setHolderRelation((current) => ({ ...current, [vehicle.id]: event.target.value }))} required><option value="" disabled>Seleccionar titular</option><option value="driver">El conductor</option><option value="other">Otra persona (requiere documentación)</option></select></label>
                </div>
              </form>
              <div className="mt-5 border-t border-[#F2E7E3] pt-4">
                <h3 className="text-sm font-extrabold">Documentos ({vehicleDocs.length})</h3>
                {vehicleDocs.length === 0 ? <p className="mt-2 text-sm text-[#8B7774]">No se han enviado documentos.</p> : <div className="mt-3 space-y-3">
                  {vehicleDocs.map((document) => <div key={document.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FFFCF5] p-4">
                    <div>
                      <p className="text-sm font-bold">{names[document.document_type] || document.document_type}</p>
                      <p className="mt-1 text-xs text-[#8B7774]">Estado: {document.review_status} · {new Date(document.created_at).toLocaleString("es-ES")}</p>
                      {document.review_notes && <p className="mt-1 text-xs">{document.review_notes}</p>}
                      {document.signed_url && <a href={document.signed_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-bold text-[#AA151B] underline">Abrir documento privado (15 min)</a>}
                    </div>
                    {document.review_status === "pending" && <div className="flex gap-2">
                      <button type="button" disabled={busy === document.id} onClick={() => void review("review_document", document.id, "approved")} className="rounded-lg bg-[#AA151B] px-3 py-2 text-xs font-bold text-white disabled:opacity-40">Aprobar</button>
                      <button type="button" disabled={busy === document.id} onClick={() => rejectWithReason("review_document", document.id)} className="rounded-lg border border-[#AA151B] px-3 py-2 text-xs font-bold text-[#AA151B] disabled:opacity-40">Rechazar</button>
                    </div>}
                  </div>)}
                </div>}
              </div>
            </article>;
          })}
        </div>}
      </section>
    </main>
  );
}

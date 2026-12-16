"use client";

import { getTaxiyaSession } from "@/lib/taxiya-session";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Vehicle = { id: string; driver_id: string; service_type: "taxi" | "vtc"; make: string; model: string; plate_number: string; permit_reference: string; permit_holder_name: string | null; permit_issuing_authority: string | null; permit_valid_until: string | null; service_area: string | null; service_province: string; service_autonomous_community: string | null; verification_status: string; equipment_verification_status: string; wheelchair_accessible: boolean; wheelchair_ramp_or_lift: boolean; wheelchair_securement_space: boolean; foldable_wheelchair_storage: boolean; child_stroller_capacity: number; bicycle_capacity: number; sports_equipment_capacity: number };
type Document = { id: string; owner_id: string; vehicle_id: string; document_type: string; review_status: "pending" | "approved" | "rejected"; review_notes: string | null; created_at: string; signed_url: string | null; issued_on: string | null; expires_on: string | null; validity_type: "fixed" | "indefinite" };

const names: Record<string, string> = {
  driver_identity: "Documento de identidad",
  driving_license: "Permiso de conducir",
  taxi_license: "Licencia de taxi",
  vtc_authorization: "Autorización VTC",
  vehicle_registration: "Permiso de circulación",
  insurance: "Seguro del vehículo",
  itv: "ITV",
  vehicle_equipment_photo: "Fotos del equipamiento del vehículo",
  wheelchair_equipment_photo: "Fotos de rampa, elevador y anclajes para silla de ruedas",
  other: "Otro documento",
};

export default function AdminVerificationPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [localChecks, setLocalChecks] = useState<Record<string, boolean>>({});
  const [equipmentChecks, setEquipmentChecks] = useState<Record<string, boolean>>({});

  const hasSession = useCallback(async () => Boolean(await getTaxiyaSession()), []);

  const load = useCallback(async () => {
    const authenticated = await hasSession();
    if (!authenticated) { setMessage("Inicia sesión con la cuenta administradora."); setLoading(false); return; }
    try {
      const response = await fetch("/api/admin/driver-verification", {  cache: "no-store" });
      const result = await response.json() as { vehicles?: Vehicle[]; documents?: Document[]; error?: string };
      if (!response.ok) throw new Error(result.error || "No se pudo cargar la cola de revisión.");
      setVehicles(result.vehicles || []);
      setDocuments(result.documents || []);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Error de revisión.");
    } finally {
      setLoading(false);
    }
  }, [hasSession]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load(); });
    return () => window.cancelAnimationFrame(frame);
  }, [load]);

  async function review(action: "review_document" | "review_vehicle" | "review_equipment", id: string, decision: "approved" | "rejected", checklist?: { local_compliance_verified?: boolean; equipment_evidence_checked?: boolean }, notes = "") {
    const authenticated = await hasSession();
    if (!authenticated) { setMessage("Inicia sesión con la cuenta administradora."); return; }
    setBusy(id);
    setMessage("");
    try {
      const response = await fetch("/api/admin/driver-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "review_document"
          ? { action, document_id: id, decision, notes }
          : { action, vehicle_id: id, decision, checklist, notes }),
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

  function rejectWithReason(action: "review_document" | "review_vehicle" | "review_equipment", id: string) {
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
          <Link href="/admin/taximeters" className="rounded-xl border border-[#E8D9D4] px-4 py-2 text-sm font-bold text-[#AA151B]">Taxímetros</Link>
          <Link href="/admin/payments" className="rounded-xl border border-[#E8D9D4] px-4 py-2 text-sm font-bold text-[#AA151B]">Pagos</Link>
          <button type="button" onClick={() => void load()} disabled={loading} className="rounded-xl border border-[#E8D9D4] px-4 py-2 text-sm font-bold text-[#AA151B]">Actualizar</button>
        </header>
        <h1 className="text-3xl font-black tracking-tight">Verificación de conductores y vehículos</h1>
        <p className="mt-2 text-sm leading-6 text-[#64766f]">Revisa los documentos privados. Un vehículo solo puede activarse después de aprobar el permiso correspondiente a Taxi o VTC.</p>
        {message && <p role="status" className="mt-5 rounded-xl bg-[#FFF4C2] p-4 text-sm text-[#870F16]">{message}</p>}
        {loading ? <p className="mt-7 text-sm">Cargando solicitudes…</p> : vehicles.length === 0 ? <p className="mt-7 rounded-xl border border-[#E8D9D4] p-5 text-sm">No hay vehículos pendientes de revisión.</p> : <div className="mt-7 space-y-6">
          {vehicles.map((vehicle) => {
            const vehicleDocs = documents.filter((document) => document.vehicle_id === vehicle.id);
            const permitType = vehicle.service_type === "taxi" ? "taxi_license" : "vtc_authorization";
            const requiredTypes = ["driver_identity", "driving_license", permitType, "vehicle_registration", "insurance", "itv"];
            const missingTypes = requiredTypes.filter((type) => !vehicleDocs.some((document) => document.document_type === type && document.review_status === "approved"));
            const documentsComplete = missingTypes.length === 0;
            const localComplianceVerified = localChecks[vehicle.id] === true;
            const equipmentDocs = vehicleDocs.filter((document) => document.document_type === "vehicle_equipment_photo" || document.document_type === "wheelchair_equipment_photo");
            const hasEquipmentPhoto = equipmentDocs.some((document) => document.document_type === "vehicle_equipment_photo" && document.review_status === "approved");
            const hasWheelchairPhoto = equipmentDocs.some((document) => document.document_type === "wheelchair_equipment_photo" && document.review_status === "approved");
            const equipmentEvidenceComplete = hasEquipmentPhoto && (!vehicle.wheelchair_accessible || hasWheelchairPhoto);
            const equipmentDeclared = vehicle.wheelchair_accessible || vehicle.wheelchair_ramp_or_lift || vehicle.wheelchair_securement_space || vehicle.foldable_wheelchair_storage || vehicle.child_stroller_capacity > 0 || vehicle.bicycle_capacity > 0 || vehicle.sports_equipment_capacity > 0;
            return <article key={vehicle.id} className="rounded-2xl border border-[#E8D9D4] p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="rounded-full bg-[#FFF4C2] px-3 py-1 text-xs font-extrabold text-[#870F16]">{vehicle.service_type.toUpperCase()}</span>
                  <h2 className="mt-3 text-xl font-black">{vehicle.make} {vehicle.model} · {vehicle.plate_number}</h2>
                  <p className="mt-1 text-sm text-[#64766f]">Provincia: {vehicle.service_province} · Municipio: {vehicle.service_area || "—"} · Comunidad: {vehicle.service_autonomous_community || "—"}</p><p className="mt-1 text-sm text-[#64766f]">Permiso declarado: {vehicle.permit_reference || "—"}</p>
                  <p className="mt-1 text-xs text-[#64766f]">Titular: {vehicle.permit_holder_name || "—"} · Organismo emisor: {vehicle.permit_issuing_authority || "—"} · Caducidad: {vehicle.permit_valid_until || "—"}</p>
                  <p className="mt-1 text-xs text-[#8B7774]">ID del conductor: {vehicle.driver_id}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy === vehicle.id || !documentsComplete || !localComplianceVerified} onClick={() => void review("review_vehicle", vehicle.id, "approved", { local_compliance_verified: true })} className="rounded-xl bg-[#AA151B] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40">Aprobar vehículo</button>
                  <button type="button" disabled={busy === vehicle.id} onClick={() => rejectWithReason("review_vehicle", vehicle.id)} className="rounded-xl border border-[#AA151B] px-4 py-2.5 text-sm font-bold text-[#AA151B] disabled:opacity-40">Rechazar</button>
                </div>
              </div>
              {!documentsComplete && <p className="mt-3 text-xs font-semibold text-[#870F16]">Documentos pendientes de aprobar: {missingTypes.join(", ")}.</p>}
              <label className="mt-4 flex items-start gap-3 text-xs leading-5 text-[#64766f]">
                <input type="checkbox" checked={localComplianceVerified} onChange={(event) => setLocalChecks((current) => ({ ...current, [vehicle.id]: event.target.checked }))} className="mt-1" />
                He comprobado los requisitos legales y territoriales adicionales aplicables a esta licencia en la provincia indicada.
              </label>

              {vehicle.equipment_verification_status === "pending" && equipmentDeclared && <section className="mt-5 rounded-xl border border-[#E8D9D4] bg-[#FFFCF5] p-4">
                <h3 className="text-sm font-extrabold text-[#AA151B]">Verificación independiente del equipamiento</h3>
                <p className="mt-2 text-xs text-[#64766f]">El conductor declara estas características. No se asignarán viajes especiales hasta su aprobación.</p>
                <ul className="mt-3 space-y-1 text-sm">
                  {vehicle.wheelchair_accessible && <li>Vehículo adaptado para silla de ruedas</li>}
                  {vehicle.wheelchair_ramp_or_lift && <li>Rampa o elevador</li>}
                  {vehicle.wheelchair_securement_space && <li>Anclajes y espacio de fijación</li>}
                  {vehicle.foldable_wheelchair_storage && <li>Espacio para silla plegada</li>}
                  {vehicle.child_stroller_capacity > 0 && <li>Carritos infantiles: {vehicle.child_stroller_capacity}</li>}
                  {vehicle.bicycle_capacity > 0 && <li>Bicicletas: {vehicle.bicycle_capacity}</li>}
                  {vehicle.sports_equipment_capacity > 0 && <li>Equipo deportivo: {vehicle.sports_equipment_capacity}</li>}
                </ul>
                <p className="mt-3 text-xs font-semibold">Foto general: {hasEquipmentPhoto ? "aprobada" : "pendiente"}{vehicle.wheelchair_accessible ? (hasWheelchairPhoto ? " · Foto de accesibilidad aprobada" : " · Falta foto de rampa/elevador y anclajes") : ""}.</p>
                <label className="mt-4 flex items-start gap-3 text-xs leading-5 text-[#64766f]">
                  <input type="checkbox" checked={equipmentChecks[vehicle.id] === true} onChange={(event) => setEquipmentChecks((current) => ({...current,[vehicle.id]:event.target.checked}))} className="mt-1" />
                  He revisado las fotos y confirmado que muestran el equipamiento declarado, su instalación y su estado.
                </label>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" disabled={busy === vehicle.id || !equipmentEvidenceComplete || equipmentChecks[vehicle.id] !== true} onClick={() => void review("review_equipment",vehicle.id,"approved",{equipment_evidence_checked:true})} className="rounded-xl bg-[#AA151B] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40">Aprobar equipamiento</button>
                  <button type="button" disabled={busy === vehicle.id} onClick={() => rejectWithReason("review_equipment",vehicle.id)} className="rounded-xl border border-[#AA151B] px-4 py-2.5 text-sm font-bold text-[#AA151B] disabled:opacity-40">Rechazar equipamiento</button>
                </div>
              </section>}
              <div className="mt-5 border-t border-[#F2E7E3] pt-4">
                <h3 className="text-sm font-extrabold">Documentos ({vehicleDocs.length})</h3>
                {vehicleDocs.length === 0 ? <p className="mt-2 text-sm text-[#8B7774]">No se han enviado documentos.</p> : <div className="mt-3 space-y-3">
                  {vehicleDocs.map((document) => <div key={document.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FFFCF5] p-4">
                    <div>
                      <p className="text-sm font-bold">{names[document.document_type] || document.document_type}</p>
                      <p className="mt-1 text-xs text-[#8B7774]">Estado: {document.review_status} · {new Date(document.created_at).toLocaleString("es-ES")}</p>{document.issued_on && <p className="mt-1 text-xs text-[#625B5B]">Fecha de expedición: {new Date(document.issued_on + "T00:00:00").toLocaleDateString("es-ES")}</p>}{document.expires_on && <p className="mt-1 text-xs font-semibold text-[#80551b]">Válido hasta: {new Date(document.expires_on + "T00:00:00").toLocaleDateString("es-ES")}</p>}{document.validity_type === "indefinite" && <p className="mt-1 text-xs font-semibold text-[#80551b]">Validez indefinida declarada; requiere comprobación oficial.</p>}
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

"use client";

import { getTaxiyaSession } from "@/lib/taxiya-session";
import { useTaxiyaLanguage } from "@/lib/use-taxiya-language";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type Vehicle = { id: string; service_type: "taxi" | "vtc"; make: string; model: string; plate_number: string; verification_status: string; wheelchair_accessible: boolean; wheelchair_ramp_or_lift: boolean; wheelchair_securement_space: boolean; foldable_wheelchair_storage: boolean; child_stroller_capacity: number; bicycle_capacity: number; sports_equipment_capacity: number };
type DriverDocument = { id: string; vehicle_id: string | null; document_type: string; review_status: "pending" | "approved" | "rejected"; review_notes: string | null; created_at: string; issued_on: string | null; expires_on: string | null; validity_type: "fixed" | "indefinite" };
type DocumentAlert = { id: string; document_id: string; alert_type: "expires_30" | "expires_15" | "expires_7" | "expired"; expires_on: string; created_at: string; read_at: string | null };

const labels = {
  es: {
    title: "Documentación del conductor", subtitle: "Sube los documentos de cada vehículo para que TAXIYA pueda revisar sus permisos.",
    alertsTitle: "Avisos sobre vencimiento", alert30: "Este documento vence dentro de 30 días.", alert15: "Este documento vence dentro de 15 días.", alert7: "Este documento vence dentro de 7 días.", alertExpired: "Este documento está caducado. Actualízalo cuanto antes.", noAlerts: "No hay avisos de vencimiento."
    login: "Inicia sesión para gestionar tus documentos.", loading: "Cargando…", vehicle: "Vehículo", type: "Tipo de documento",
    file: "Archivo (PDF, JPG, PNG o WebP; máximo 10 MB)", upload: "Enviar para revisión", uploading: "Subiendo…",
    empty: "Primero registra un vehículo.", noDocs: "Todavía no has enviado documentos.",
    pending: "Pendiente de revisión", approved: "Aprobado", rejected: "Rechazado", error: "No se pudo completar la operación.",
    success: "Documento enviado de forma segura. Las pruebas del equipamiento se revisan por separado y no habilitan el vehículo automáticamente.",
    back: "Volver al panel", note: "Los documentos se guardan en un almacenamiento privado. Solo tú y el personal autorizado pueden revisarlos.",
    types: { driver_identity: "Documento de identidad", driving_license: "Permiso de conducir", taxi_license: "Licencia de taxi", vtc_authorization: "Autorización VTC", vehicle_registration: "Permiso de circulación", insurance: "Seguro del vehículo", itv: "ITV", vehicle_equipment_photo: "Fotos del equipamiento del vehículo", wheelchair_equipment_photo: "Fotos de rampa, elevador y anclajes para silla de ruedas", other: "Otro documento" },
  },
  ru: {
    title: "Документы водителя", subtitle: "Загрузи документы на каждый автомобиль для проверки разрешений TAXIYA.",
    alertsTitle: "Уведомления о сроках документов", alert30: "Срок документа заканчивается через 30 дней.", alert15: "Срок документа заканчивается через 15 дней.", alert7: "Срок документа заканчивается через 7 дней.", alertExpired: "Документ просрочен. Обнови его как можно скорее.", noAlerts: "Уведомлений о сроках пока нет."
    login: "Войди в аккаунт, чтобы управлять документами.", loading: "Загрузка…", vehicle: "Автомобиль", type: "Тип документа",
    file: "Файл (PDF, JPG, PNG или WebP; максимум 10 МБ)", upload: "Отправить на проверку", uploading: "Загружаем…",
    empty: "Сначала зарегистрируй автомобиль.", noDocs: "Ты ещё не отправлял документы.",
    pending: "Ожидает проверки", approved: "Одобрен", rejected: "Отклонён", error: "Не удалось выполнить операцию.",
    success: "Документ отправлен. Специальное оснащение не будет использоваться для подбора поездок до отдельного одобрения TAXIYA.",
    back: "Назад в кабинет", note: "Документы хранятся в закрытом хранилище. Доступ есть только у тебя и уполномоченных сотрудников.",
    types: { driver_identity: "Документ личности", driving_license: "Водительское удостоверение", taxi_license: "Лицензия такси", vtc_authorization: "Разрешение VTC", vehicle_registration: "Регистрация автомобиля", insurance: "Страховка автомобиля", itv: "Техосмотр ITV", vehicle_equipment_photo: "Фотографии оснащения автомобиля", wheelchair_equipment_photo: "Фото пандуса, подъёмника и креплений коляски", other: "Другой документ" },
  },
  en: {
    title: "Driver documents", subtitle: "Upload the documents for each vehicle so TAXIYA can verify its permits.",
    alertsTitle: "Document expiry alerts", alert30: "This document expires in 30 days.", alert15: "This document expires in 15 days.", alert7: "This document expires in 7 days.", alertExpired: "This document has expired. Please replace it as soon as possible.", noAlerts: "There are no document expiry alerts."
    login: "Sign in to manage your documents.", loading: "Loading…", vehicle: "Vehicle", type: "Document type",
    file: "File (PDF, JPG, PNG or WebP; maximum 10 MB)", upload: "Submit for review", uploading: "Uploading…",
    empty: "Register a vehicle first.", noDocs: "You have not submitted any documents yet.",
    pending: "Pending review", approved: "Approved", rejected: "Rejected", error: "The operation could not be completed.",
    success: "Document securely submitted. Special equipment cannot be used for trip matching until TAXIYA approves it separately.",
    back: "Back to dashboard", note: "Documents are stored privately. Only you and authorized staff can review them.",
    types: { driver_identity: "Identity document", driving_license: "Driving licence", taxi_license: "Taxi licence", vtc_authorization: "VTC authorization", vehicle_registration: "Vehicle registration", insurance: "Vehicle insurance", itv: "ITV inspection", vehicle_equipment_photo: "Vehicle equipment photos", wheelchair_equipment_photo: "Wheelchair ramp, lift and securement photos", other: "Other document" },
  },
  fr: {
    title: "Documents du chauffeur", subtitle: "Téléversez les documents de chaque véhicule afin que TAXIYA puisse vérifier ses autorisations.",
    alertsTitle: "Alertes d’expiration des documents", alert30: "Ce document expire dans 30 jours.", alert15: "Ce document expire dans 15 jours.", alert7: "Ce document expire dans 7 jours.", alertExpired: "Ce document a expiré. Veuillez le renouveler dès que possible.", noAlerts: "Aucune alerte d’expiration."
    login: "Connectez-vous pour gérer vos documents.", loading: "Chargement…", vehicle: "Véhicule", type: "Type de document",
    file: "Fichier (PDF, JPG, PNG ou WebP ; 10 Mo maximum)", upload: "Envoyer pour vérification", uploading: "Envoi…",
    empty: "Enregistrez d’abord un véhicule.", noDocs: "Vous n’avez pas encore envoyé de documents.",
    pending: "En attente de vérification", approved: "Approuvé", rejected: "Refusé", error: "L’opération n’a pas pu être effectuée.",
    success: "Document envoyé. Les équipements spéciaux ne seront utilisés pour les trajets qu’après validation séparée par TAXIYA.",
    back: "Retour au tableau de bord", note: "Les documents sont conservés dans un espace privé. Seuls vous et le personnel autorisé pouvez les consulter.",
    types: { driver_identity: "Pièce d’identité", driving_license: "Permis de conduire", taxi_license: "Licence de taxi", vtc_authorization: "Autorisation VTC", vehicle_registration: "Certificat d’immatriculation", insurance: "Assurance du véhicule", itv: "Contrôle technique ITV", vehicle_equipment_photo: "Photos des équipements du véhicule", wheelchair_equipment_photo: "Photos de la rampe, du hayon et des fixations", other: "Autre document" },
  },
} as const;

export default function DriverDocumentsPage() {
  const [language, setLanguage] = useTaxiyaLanguage();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [documents, setDocuments] = useState<DriverDocument[]>([]);
  const [alerts, setAlerts] = useState<DocumentAlert[]>([]);
  const [vehicleId, setVehicleId] = useState("");
  const [documentType, setDocumentType] = useState("driver_identity");
  const [issuedOn, setIssuedOn] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [validityType, setValidityType] = useState<"fixed" | "indefinite">("fixed");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const t = labels[language];

  const loadDocuments = useCallback(async () => {
    const session = await getTaxiyaSession();
    if (!session) { setMessage(t.login); setLoading(false); return; }
    try {
      const response = await fetch("/api/driver/documents", { credentials: "same-origin", cache: "no-store" });
      const result = await response.json() as { vehicles?: Vehicle[]; documents?: DriverDocument[]; alerts?: DocumentAlert[]; error?: string };
      if (!response.ok) throw new Error(result.error || t.error);
      const nextVehicles = result.vehicles || [];
      setVehicles(nextVehicles);
      setDocuments(result.documents || []);
      setAlerts(result.alerts || []);
      setVehicleId((current) => current || nextVehicles[0]?.id || "");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t.error);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void loadDocuments(); });
    return () => window.cancelAnimationFrame(frame);
  }, [loadDocuments]);

  const selectedVehicle = vehicles.find((vehicle) => vehicle.id === vehicleId);
  const availableTypes = [
    "driver_identity", "driving_license",
    ...(selectedVehicle?.service_type === "taxi" ? ["taxi_license"] : []),
    ...(selectedVehicle?.service_type === "vtc" ? ["vtc_authorization"] : []),
    "vehicle_registration", "insurance", "itv",
    ...(selectedVehicle && (selectedVehicle.wheelchair_accessible || selectedVehicle.wheelchair_ramp_or_lift || selectedVehicle.wheelchair_securement_space || selectedVehicle.foldable_wheelchair_storage || selectedVehicle.child_stroller_capacity > 0 || selectedVehicle.bicycle_capacity > 0 || selectedVehicle.sports_equipment_capacity > 0) ? ["vehicle_equipment_photo"] : []),
    ...(selectedVehicle?.wheelchair_accessible ? ["wheelchair_equipment_photo"] : []), "other",
  ] as const;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!vehicleId || !file || busy) { setMessage(t.error); return; }
    const session = await getTaxiyaSession();
    if (!session) { setMessage(t.login); return; }
    setBusy(true);
    setMessage("");
    try {
      const form = new FormData();
      form.set("vehicle_id", vehicleId);
      form.set("document_type", documentType);
      form.set("issued_on", issuedOn);
      form.set("expires_on", expiresOn);
      form.set("validity_type", validityType);
      form.set("file", file);
      const response = await fetch("/api/driver/documents", { method: "POST", credentials: "same-origin", body: form });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || t.error);
      setFile(null);
      setIssuedOn("");
      setExpiresOn("");
      setValidityType("fixed");
      setMessage(t.success);
      await loadDocuments();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#FFFBF2] px-5 py-8 text-[#28191A] sm:py-14">
      <section className="mx-auto max-w-3xl rounded-[2rem] border border-[#F2E7E3] bg-white p-6 shadow-[0_24px_70px_-35px_rgba(13,54,46,0.28)] sm:p-9">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Link href="/driver" className="text-lg font-black tracking-[0.17em] text-[#AA151B]">TAXIYA</Link>
          <div className="flex gap-1 rounded-full border border-[#E8D9D4] bg-white p-1">
            <button type="button" onClick={() => setLanguage("es")} className={language === "es" ? "rounded-full bg-[#AA151B] px-3 py-2 text-xs font-bold text-white" : "rounded-full px-3 py-2 text-xs font-bold"}>ES</button>
            <button type="button" onClick={() => setLanguage("ru")} className={language === "ru" ? "rounded-full bg-[#AA151B] px-3 py-2 text-xs font-bold text-white" : "rounded-full px-3 py-2 text-xs font-bold"}>RU</button>
            <button type="button" onClick={() => setLanguage("en")} className={language === "en" ? "rounded-full bg-[#AA151B] px-3 py-2 text-xs font-bold text-white" : "rounded-full px-3 py-2 text-xs font-bold"}>EN</button>
            <button type="button" onClick={() => setLanguage("fr")} className={language === "fr" ? "rounded-full bg-[#AA151B] px-3 py-2 text-xs font-bold text-white" : "rounded-full px-3 py-2 text-xs font-bold"}>FR</button>
          </div>
        </header>
        <h1 className="text-3xl font-black tracking-tight">{t.title}</h1>
        <p className="mt-2 text-sm leading-6 text-[#64766f]">{t.subtitle}</p>
        <p className="mt-4 rounded-xl bg-[#FFF9E6] p-4 text-xs leading-5 text-[#6D5140]">{t.note}</p>
        {loading ? <p className="mt-7 text-sm">{t.loading}</p> : vehicles.length === 0 ? <p className="mt-7 text-sm">{t.empty}</p> : <>
          <form onSubmit={submit} className="mt-7 space-y-4">
            <label className="block text-sm font-bold">{t.vehicle}
              <select value={vehicleId} onChange={(event) => { setVehicleId(event.target.value); setDocumentType("driver_identity"); setIssuedOn(""); setExpiresOn(""); setValidityType("fixed"); }} className="mt-2 w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3.5 text-sm">
                {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.service_type.toUpperCase()} · {vehicle.make} {vehicle.model} · {vehicle.plate_number}</option>)}
              </select>
            </label>
            <label className="block text-sm font-bold">{t.type}
              <select value={documentType} onChange={(event) => { setDocumentType(event.target.value); setIssuedOn(""); setExpiresOn(""); setValidityType("fixed"); }} className="mt-2 w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3.5 text-sm">
                {availableTypes.map((type) => <option key={type} value={type}>{t.types[type as keyof typeof t.types]}</option>)}
              </select>
            </label>
            {(["driving_license", "insurance", "itv", "taxi_license", "vtc_authorization"].includes(documentType)) && <div className="rounded-xl border border-[#E8D9D4] p-4">
              {(["taxi_license", "vtc_authorization"].includes(documentType)) && <label className="mb-3 block text-sm font-bold">{language === "ru" ? "Дата выдачи" : language === "en" ? "Date issued" : language === "fr" ? "Date de délivrance" : "Fecha de expedición"}
                <input type="date" value={issuedOn} onChange={(event) => setIssuedOn(event.target.value)} required className="mt-2 w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3 text-sm" />
              </label>}
              <label className="block text-sm font-bold">{language === "ru" ? "Срок действия до" : language === "en" ? "Valid until" : language === "fr" ? "Valable jusqu’au" : "Válido hasta"}
                <input type="date" value={expiresOn} onChange={(event) => setExpiresOn(event.target.value)} required={validityType === "fixed"} disabled={validityType === "indefinite"} className="mt-2 w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3 text-sm disabled:bg-[#F5F5F5]" />
              </label>
              {(["taxi_license", "vtc_authorization"].includes(documentType)) && <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={validityType === "indefinite"} onChange={(event) => { setValidityType(event.target.checked ? "indefinite" : "fixed"); setExpiresOn(""); }} />
                {language === "ru" ? "В документе официально не указан срок окончания" : language === "en" ? "Official document has no expiry date" : language === "fr" ? "Le document officiel ne comporte pas de date d’expiration" : "El documento oficial no tiene fecha de caducidad"}
              </label>}
            </div>}
            <label className="block text-sm font-bold">{t.file}
              <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => setFile(event.target.files?.[0] || null)} required className="mt-2 block w-full rounded-xl border border-[#E8D9D4] bg-white p-3 text-sm" />
            </label>
            <button type="submit" disabled={busy || !file} className="w-full rounded-xl bg-[#AA151B] px-5 py-4 font-extrabold text-white disabled:opacity-60">{busy ? t.uploading : t.upload}</button>
            {message && <p role="status" className="rounded-xl bg-[#FFF4C2] p-4 text-sm leading-6 text-[#870F16]">{message}</p>}
          </form>
          <div className="mt-9 border-t border-[#F2E7E3] pt-6">
            <h2 className="text-lg font-extrabold">{t.alertsTitle}</h2>
            {alerts.length === 0 ? <p className="mt-3 text-sm text-[#64766f]">{t.noAlerts}</p> : <ul className="mt-4 space-y-3">
              {alerts.map((alert) => {
                const document = documents.find((item) => item.id === alert.document_id);
                const alertText = alert.alert_type === "expired" ? t.alertExpired : alert.alert_type === "expires_30" ? t.alert30 : alert.alert_type === "expires_15" ? t.alert15 : t.alert7;
                return <li key={alert.id} className={alert.alert_type === "expired" ? "rounded-xl border border-[#AA151B]/30 bg-[#FFF1F0] p-4" : "rounded-xl border border-[#E8D9D4] bg-[#FFF9E6] p-4"}>
                  <p className="text-sm font-bold">{document ? t.types[document.document_type as keyof typeof t.types] || document.document_type : t.title}</p>
                  <p className="mt-1 text-sm">{alertText}</p>
                  <p className="mt-2 text-xs text-[#625B5B]">{new Date(alert.expires_on + "T00:00:00").toLocaleDateString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES")}</p>
                </li>;
              })}
            </ul>}
          </div>
          <div className="mt-9 border-t border-[#F2E7E3] pt-6">
            <h2 className="text-lg font-extrabold">{language === "ru" ? "Отправленные документы" : language === "en" ? "Submitted documents" : language === "fr" ? "Documents envoyés" : "Documentos enviados"}</h2>
            {documents.length === 0 ? <p className="mt-3 text-sm text-[#64766f]">{t.noDocs}</p> : <ul className="mt-4 space-y-3">
              {documents.map((document) => <li key={document.id} className="rounded-xl border border-[#E8D9D4] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold">{t.types[document.document_type as keyof typeof t.types] || document.document_type}</p>
                  <span className="rounded-full bg-[#FFF4C2] px-3 py-1 text-xs font-bold">{document.review_status === "approved" ? t.approved : document.review_status === "rejected" ? t.rejected : t.pending}</span>
                </div>
                {document.issued_on && <p className="mt-2 text-xs text-[#625B5B]">{language === "ru" ? "Выдан: " : language === "en" ? "Issued: " : language === "fr" ? "Délivré le : " : "Expedido: "}{new Date(document.issued_on + "T00:00:00").toLocaleDateString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES")}</p>}{document.expires_on && <p className="mt-2 text-xs text-[#625B5B]">{language === "ru" ? "Действителен до: " : language === "en" ? "Expires: " : language === "fr" ? "Expire le : " : "Caduca: "}{new Date(document.expires_on + "T00:00:00").toLocaleDateString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES")}</p>}{document.validity_type === "indefinite" && <p className="mt-2 text-xs text-[#625B5B]">{language === "ru" ? "Срок не ограничен (подтверждается администратором)" : language === "en" ? "Indefinite validity (subject to admin verification)" : language === "fr" ? "Validité indéfinie (sous réserve de vérification)" : "Validez indefinida (sujeta a verificación)"}</p>}{document.review_notes && <p className="mt-2 text-xs text-[#8B7774]">{document.review_notes}</p>}
              </li>)}
            </ul>}
          </div>
        </>}
        <Link href="/driver" className="mt-8 inline-block text-sm font-bold text-[#AA151B] hover:underline">← {t.back}</Link>
      </section>
    </main>
  );
}

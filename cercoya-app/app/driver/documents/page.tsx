"use client";

import TaxiyaShell from "../../components/TaxiyaShell";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import { type TaxiyaLanguage, pick, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import DocumentStatusBanner from "../DocumentStatusBanner";
import { DRIVER_REQUIRED_DOCUMENTS } from "@/lib/service-policy";
import { MAX_UPLOAD_BYTES, TOO_LARGE, documentErrorText, prepareUpload } from "@/lib/driver-documents";

type Vehicle = { id: string; service_type: "taxi" | "vtc"; make: string; model: string; plate_number: string; verification_status: string };
type DriverDocument = { id: string; vehicle_id: string | null; document_type: string; review_status: "pending" | "approved" | "rejected"; review_notes: string | null; created_at: string };

const labels = {
  es: {
    title: "Documentación del conductor", subtitle: "Sube los documentos de cada vehículo para que TAXIYA pueda revisar sus permisos.",
    login: "Inicia sesión para gestionar tus documentos.", loading: "Cargando…", vehicle: "Vehículo", type: "Tipo de documento",
    file: "Archivo (PDF, JPG, PNG o WebP; PDF: máximo 4 MB)", upload: "Enviar para revisión", uploading: "Subiendo…",
    empty: "Primero registra un vehículo.", noDocs: "Todavía no has enviado documentos.",
    pending: "Pendiente de revisión", approved: "Aprobado", rejected: "Rechazado", error: "No se pudo completar la operación.",
    success: "Documento enviado de forma segura. El vehículo permanece pendiente hasta que TAXIYA revise la documentación.",
    back: "Volver al panel", note: "Los documentos se guardan en un almacenamiento privado. Solo tú y el personal autorizado pueden revisarlos.",
    expires: "Fecha de caducidad del documento",
    types: { driver_identity: "DNI, o TIE con autorización de trabajo (UE: certificado de registro + DNI/pasaporte)", driving_license: "Permiso de conducir", taxi_license: "Licencia de taxi", vtc_authorization: "Autorización VTC", vehicle_registration: "Permiso de circulación", insurance: "Seguro del vehículo", itv: "ITV", dgt_driver_record: "Certificado/consulta DGT del conductor", holder_identity: "Documento de identidad del titular de la licencia", holder_authorization: "Autorización del titular de la licencia", other: "Otro documento" },
  },
  ru: {
    title: "Документы водителя", subtitle: "Загрузи документы на каждый автомобиль для проверки разрешений TAXIYA.",
    login: "Войди в аккаунт, чтобы управлять документами.", loading: "Загрузка…", vehicle: "Автомобиль", type: "Тип документа",
    file: "Файл (PDF, JPG, PNG или WebP; PDF до 4 МБ)", upload: "Отправить на проверку", uploading: "Загружаем…",
    empty: "Сначала зарегистрируй автомобиль.", noDocs: "Ты ещё не отправлял документы.",
    pending: "Ожидает проверки", approved: "Одобрен", rejected: "Отклонён", error: "Не удалось выполнить операцию.",
    success: "Документ безопасно отправлен. Автомобиль останется на проверке до решения TAXIYA.",
    back: "Назад в кабинет", note: "Документы хранятся в закрытом хранилище. Доступ есть только у тебя и уполномоченных сотрудников.",
    expires: "Срок действия документа",
    types: { driver_identity: "DNI или TIE с правом на работу (граждане ЕС: certificado de registro + паспорт)", driving_license: "Водительское удостоверение", taxi_license: "Лицензия такси", vtc_authorization: "Разрешение VTC", vehicle_registration: "Регистрация автомобиля", insurance: "Страховка автомобиля", itv: "Техосмотр ITV", dgt_driver_record: "Справка DGT о водителе (Tráfico)", holder_identity: "Документ личности владельца лицензии", holder_authorization: "Разрешение владельца лицензии", other: "Другой документ" },
  },
  en: {
    title: "Driver documents", subtitle: "Upload the documents for each vehicle so TAXIYA can verify its permits.",
    login: "Sign in to manage your documents.", loading: "Loading…", vehicle: "Vehicle", type: "Document type",
    file: "File (PDF, JPG, PNG or WebP; PDF up to 4 MB)", upload: "Submit for review", uploading: "Uploading…",
    empty: "Register a vehicle first.", noDocs: "You have not submitted any documents yet.",
    pending: "Pending review", approved: "Approved", rejected: "Rejected", error: "The operation could not be completed.",
    success: "Document securely submitted. The vehicle remains pending until TAXIYA reviews the documents.",
    back: "Back to dashboard", note: "Documents are stored privately. Only you and authorized staff can review them.",
    expires: "Document expiry date",
    types: { driver_identity: "DNI, or TIE with work authorisation (EU: registration certificate + ID/passport)", driving_license: "Driving licence", taxi_license: "Taxi licence", vtc_authorization: "VTC authorization", vehicle_registration: "Vehicle registration", insurance: "Vehicle insurance", itv: "ITV inspection", dgt_driver_record: "DGT driver record (Tráfico)", holder_identity: "Licence holder identity document", holder_authorization: "Licence holder authorisation", other: "Other document" },
  },
  fr: {
    title: "Documents du chauffeur", subtitle: "Téléversez les documents de chaque véhicule afin que TAXIYA puisse vérifier ses autorisations.",
    login: "Connectez-vous pour gérer vos documents.", loading: "Chargement…", vehicle: "Véhicule", type: "Type de document",
    file: "Fichier (PDF, JPG, PNG ou WebP ; PDF : 4 Mo maximum)", upload: "Envoyer pour vérification", uploading: "Envoi…",
    empty: "Enregistrez d’abord un véhicule.", noDocs: "Vous n’avez pas encore envoyé de documents.",
    pending: "En attente de vérification", approved: "Approuvé", rejected: "Refusé", error: "L’opération n’a pas pu être effectuée.",
    success: "Document envoyé de manière sécurisée. Le véhicule reste en attente jusqu’à la vérification par TAXIYA.",
    back: "Retour au tableau de bord", note: "Les documents sont conservés dans un espace privé. Seuls vous et le personnel autorisé pouvez les consulter.",
    expires: "Date d’expiration du document",
    types: { driver_identity: "DNI, ou TIE avec autorisation de travail (UE : certificat d’enregistrement + pièce d’identité)", driving_license: "Permis de conduire", taxi_license: "Licence de taxi", vtc_authorization: "Autorisation VTC", vehicle_registration: "Certificat d’immatriculation", insurance: "Assurance du véhicule", itv: "Contrôle technique ITV", dgt_driver_record: "Certificat DGT du conducteur (Tráfico)", holder_identity: "Pièce d’identité du titulaire de la licence", holder_authorization: "Autorisation du titulaire de la licence", other: "Autre document" },
  }, de: {"title":"Fahrerdokumente","subtitle":"Lade die Dokumente für jedes Fahrzeug hoch, damit TAXIYA seine Lizenzen prüfen kann.","login":"Melde dich an, um deine Dokumente zu verwalten.","loading":"Wird geladen…","vehicle":"Fahrzeug","type":"Dokumentart","file":"Datei (PDF, JPG, PNG oder WebP; PDF maximal 4 MB)","upload":"Zur Prüfung senden","uploading":"Wird hochgeladen…","empty":"Registriere zuerst ein Fahrzeug.","noDocs":"Du hast noch keine Dokumente gesendet.","pending":"Prüfung ausstehend","approved":"Genehmigt","rejected":"Abgelehnt","error":"Der Vorgang konnte nicht abgeschlossen werden.","success":"Dokument sicher gesendet. Das Fahrzeug bleibt ausstehend, bis TAXIYA die Dokumente geprüft hat.","back":"Zurück zum Dashboard","note":"Dokumente werden privat gespeichert. Nur du und befugtes Personal können sie einsehen.","expires":"Ablaufdatum des Dokuments","types":{"driver_identity":"DNI oder TIE mit Arbeitserlaubnis (EU: Registrierungsbescheinigung + Ausweis)","driving_license":"Führerschein","taxi_license":"Taxilizenz","vtc_authorization":"VTC-Genehmigung","vehicle_registration":"Fahrzeugschein","insurance":"Fahrzeugversicherung","itv":"ITV-Prüfung","dgt_driver_record":"DGT-Fahrerauszug (Tráfico)","holder_identity":"Ausweis des Lizenzinhabers","holder_authorization":"Vollmacht des Lizenzinhabers","other":"Sonstiges Dokument"}}, it: {"title":"Documenti dell'autista","subtitle":"Carica i documenti di ogni veicolo affinché TAXIYA possa verificarne le licenze.","login":"Accedi per gestire i tuoi documenti.","loading":"Caricamento…","vehicle":"Veicolo","type":"Tipo di documento","file":"File (PDF, JPG, PNG o WebP; PDF massimo 4 MB)","upload":"Invia per la verifica","uploading":"Caricamento…","empty":"Registra prima un veicolo.","noDocs":"Non hai ancora inviato documenti.","pending":"In attesa di verifica","approved":"Approvato","rejected":"Respinto","error":"Impossibile completare l'operazione.","success":"Documento inviato in modo sicuro. Il veicolo resta in attesa finché TAXIYA non verifica i documenti.","back":"Torna al pannello","note":"I documenti sono conservati in modo privato. Solo tu e il personale autorizzato potete vederli.","expires":"Data di scadenza del documento","types":{"driver_identity":"DNI o TIE con permesso di lavoro (UE: certificato di registrazione + documento)","driving_license":"Patente di guida","taxi_license":"Licenza taxi","vtc_authorization":"Autorizzazione VTC","vehicle_registration":"Libretto di circolazione","insurance":"Assicurazione del veicolo","itv":"Revisione ITV","dgt_driver_record":"Certificato conducente DGT (Tráfico)","holder_identity":"Documento d'identità del titolare della licenza","holder_authorization":"Autorizzazione del titolare della licenza","other":"Altro documento"}}, zh: {"title":"司机证件","subtitle":"为每辆车上传证件，以便 TAXIYA 核验其许可证。","login":"请登录管理你的证件。","loading":"加载中…","vehicle":"车辆","type":"证件类型","file":"文件（PDF、JPG、PNG 或 WebP；PDF 最大 4 MB）","upload":"提交审核","uploading":"正在上传…","empty":"请先登记车辆。","noDocs":"你还没有提交任何证件。","pending":"等待审核","approved":"已通过","rejected":"未通过","error":"操作未能完成。","success":"证件已安全提交。TAXIYA 审核证件前，车辆将保持待审核状态。","back":"返回面板","note":"证件私密保存，仅你本人和授权人员可查看。","expires":"证件到期日","types":{"driver_identity":"DNI，或带工作许可的 TIE（欧盟公民：登记证明 + 身份证件）","driving_license":"驾驶证","taxi_license":"出租车执照","vtc_authorization":"VTC 许可","vehicle_registration":"车辆登记证","insurance":"车辆保险","itv":"ITV 车检","dgt_driver_record":"DGT 驾驶记录（Tráfico）","holder_identity":"执照持有人身份证件","holder_authorization":"执照持有人授权书","other":"其他证件"}}, nl: {
    title: "Chauffeursdocumenten", subtitle: "Upload de documenten van elk voertuig, zodat TAXIYA de vergunningen kan controleren.",
    login: "Log in om je documenten te beheren.", loading: "Laden…", vehicle: "Voertuig", type: "Soort document",
    file: "Bestand (PDF, JPG, PNG of WebP; PDF tot 4 MB)", upload: "Ter controle versturen", uploading: "Uploaden…",
    empty: "Meld eerst een voertuig aan.", noDocs: "Je hebt nog geen documenten verstuurd.",
    pending: "Wacht op controle", approved: "Goedgekeurd", rejected: "Afgewezen", error: "De actie is niet gelukt.",
    success: "Document veilig verstuurd. Het voertuig blijft in behandeling totdat TAXIYA de documenten heeft gecontroleerd.",
    back: "Terug naar het paneel", note: "Documenten worden privé bewaard. Alleen jij en bevoegde medewerkers kunnen ze bekijken.",
    expires: "Vervaldatum van het document",
    types: { driver_identity: "DNI, of TIE met werkvergunning (EU: registratiebewijs + identiteitskaart/paspoort)", driving_license: "Rijbewijs", taxi_license: "Taxivergunning", vtc_authorization: "VTC-vergunning", vehicle_registration: "Kentekenbewijs", insurance: "Autoverzekering", itv: "ITV-keuring", dgt_driver_record: "DGT-uittreksel van de chauffeur (Tráfico)", holder_identity: "Identiteitsbewijs van de vergunninghouder", holder_authorization: "Machtiging van de vergunninghouder", other: "Ander document" },
  }, no: {
    title: "Sjåførdokumenter", subtitle: "Last opp dokumentene for hver bil, så TAXIYA kan kontrollere løyvene.",
    login: "Logg inn for å administrere dokumentene dine.", loading: "Laster…", vehicle: "Bil", type: "Dokumenttype",
    file: "Fil (PDF, JPG, PNG eller WebP; PDF inntil 4 MB)", upload: "Send til kontroll", uploading: "Laster opp…",
    empty: "Registrer en bil først.", noDocs: "Du har ikke sendt inn noen dokumenter ennå.",
    pending: "Venter på kontroll", approved: "Godkjent", rejected: "Avvist", error: "Handlingen kunne ikke fullføres.",
    success: "Dokumentet er sendt trygt. Bilen står på vent til TAXIYA har kontrollert dokumentene.",
    back: "Tilbake til panelet", note: "Dokumentene lagres privat. Bare du og autoriserte medarbeidere kan se dem.",
    expires: "Dokumentets utløpsdato",
    types: { driver_identity: "DNI, eller TIE med arbeidstillatelse (EU: registreringsbevis + ID-kort/pass)", driving_license: "Førerkort", taxi_license: "Taxiløyve", vtc_authorization: "VTC-løyve", vehicle_registration: "Vognkort", insurance: "Bilforsikring", itv: "ITV-kontroll", dgt_driver_record: "DGT-førerutskrift (Tráfico)", holder_identity: "Løyvehaverens legitimasjon", holder_authorization: "Fullmakt fra løyvehaveren", other: "Annet dokument" },
  },
} as const;

export default function DriverDocumentsPage() {
  const [language] = useTaxiyaLanguage();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [documents, setDocuments] = useState<DriverDocument[]>([]);
  const [vehicleId, setVehicleId] = useState("");
  const [documentType, setDocumentType] = useState("driver_identity");
  const [file, setFile] = useState<File | null>(null);
  const [expiresOn, setExpiresOn] = useState("");
  const [noExpiry, setNoExpiry] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const t = labels[language];

  const loadDocuments = useCallback(async () => {
    const session = await getTaxiyaSession();
    const token = session?.access_token || "";
    if (!token) { setMessage(t.login); setLoading(false); return; }
    try {
      const response = await fetch("/api/driver/documents", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
      const result = await response.json().catch(() => ({})) as { vehicles?: Vehicle[]; documents?: DriverDocument[]; error?: string };
      if (!response.ok) throw new Error(documentErrorText(response.status, result.error || "", language, t.error));
      const nextVehicles = result.vehicles || [];
      setVehicles(nextVehicles);
      setDocuments(result.documents || []);
      setVehicleId((current) => current || nextVehicles[0]?.id || "");
    } catch (error) {
      setMessage(error instanceof Error && !(error instanceof TypeError) ? error.message : t.error);
    } finally {
      setLoading(false);
    }
  }, [t, language]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void loadDocuments(); });
    return () => window.cancelAnimationFrame(frame);
  }, [loadDocuments]);

  const selectedVehicle = vehicles.find((vehicle) => vehicle.id === vehicleId);
  const availableTypes = [
    "driver_identity", "driving_license",
    ...(selectedVehicle?.service_type === "taxi" ? ["taxi_license"] : []),
    ...(selectedVehicle?.service_type === "vtc" ? ["vtc_authorization"] : []),
    "vehicle_registration", "insurance", "itv", "dgt_driver_record", "holder_identity", "holder_authorization", "other",
  ] as const;
  // One line per required document, so the driver sees at a glance what is still missing.
  const checklist = selectedVehicle ? DRIVER_REQUIRED_DOCUMENTS[selectedVehicle.service_type].map((type) => {
    const latest = documents.find((document) => document.vehicle_id === selectedVehicle.id && document.document_type === type);
    return { type, status: latest?.review_status ?? "missing" as const, notes: latest?.review_status === "rejected" ? latest.review_notes : null };
  }) : [];
  const sentCount = checklist.filter((item) => item.status === "pending" || item.status === "approved").length;
  const needsExpiry = ["driving_license", "dgt_driver_record", "itv", "insurance"].includes(documentType);
  const mayBeIndefinite = ["taxi_license", "vtc_authorization"].includes(documentType);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!vehicleId || !file || busy) { setMessage(t.error); return; }
    const session = await getTaxiyaSession();
    const token = session?.access_token || "";
    if (!token) { setMessage(t.login); return; }
    setBusy(true);
    setMessage("");
    try {
      const upload = await prepareUpload(file);
      if (upload.size > MAX_UPLOAD_BYTES) throw new Error(TOO_LARGE[language]);
      const form = new FormData();
      form.set("vehicle_id", vehicleId);
      form.set("document_type", documentType);
      if (expiresOn && !(mayBeIndefinite && noExpiry)) form.set("expires_on", expiresOn);
      if (mayBeIndefinite && noExpiry) form.set("validity_type", "indefinite");
      form.set("file", upload);
      const response = await fetch("/api/driver/documents", { method: "POST", headers: { Authorization: "Bearer " + token }, body: form });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(documentErrorText(response.status, result.error || "", language, t.error));
      setFile(null);
      formElement.reset();
      setExpiresOn("");
      setNoExpiry(false);
      setMessage(t.success);
      await loadDocuments();
    } catch (error) {
      setMessage(error instanceof Error && !(error instanceof TypeError) ? error.message : t.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <TaxiyaShell wide>
      <section className="mx-auto max-w-3xl rounded-[2rem] border border-[#F2E7E3] bg-white p-6 shadow-[0_24px_70px_-35px_rgba(13,54,46,0.28)] sm:p-9">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Link href="/driver" className="text-lg font-black tracking-[0.17em] text-[#E2001A]">TAXIYA</Link>
        </header>
        <h1 className="text-3xl font-black tracking-tight">{t.title}</h1>
        <p className="mt-2 text-sm leading-6 text-[#64766f]">{t.subtitle}</p>
        <div className="mt-4"><DocumentStatusBanner /></div>
        <p className="mt-4 rounded-xl bg-[#FFF9E6] p-4 text-xs leading-5 text-[#6D5140]">{t.note}</p>
        {loading ? <p className="mt-7 text-sm">{t.loading}</p> : vehicles.length === 0 ? <p className="mt-7 text-sm">{message || t.empty}{message === t.login && <> <Link href="/login" className="font-bold text-[#E2001A] underline">→</Link></>}</p> : <>
          <section className="mt-7 rounded-2xl border-2 border-[#FFCC00] bg-[#FFFBEA] p-5">
            <h2 className="text-lg font-extrabold">{pick(language, { es: "Documentos necesarios", en: "Documents needed", ru: "Какие документы нужны", fr: "Documents nécessaires", de: "Benötigte Dokumente", it: "Documenti necessari", zh: "所需证件", nl: "Benodigde documenten", no: "Nødvendige dokumenter" })} · {sentCount}/{checklist.length}</h2>
            <ul className="mt-3 space-y-1">
              {checklist.map((item) => <li key={item.type}>
                <button type="button" onClick={() => { setDocumentType(item.type); setExpiresOn(""); setNoExpiry(false); }} className={"flex min-h-[44px] w-full items-center gap-3 rounded-xl px-2 text-left text-[15px] font-semibold " + (documentType === item.type ? "bg-white ring-2 ring-[#E2001A]" : "")}>
                  <span aria-hidden="true" className="w-5 shrink-0 text-center">{item.status === "approved" ? "✅" : item.status === "pending" ? "🕓" : item.status === "rejected" ? "❌" : "⬜"}</span>
                  <span className="min-w-0 flex-1 py-1.5 leading-snug">{t.types[item.type]}{item.status !== "missing" && <span className="mt-0.5 block text-xs font-bold text-[#625B5B]">{t[item.status]}{item.notes ? ": " + item.notes : ""}</span>}</span>
                </button>
              </li>)}
            </ul>
          </section>
          <form onSubmit={submit} className="mt-7 space-y-4">
            <label className="block text-sm font-bold">{t.vehicle}
              <select value={vehicleId} onChange={(event) => { setVehicleId(event.target.value); setDocumentType("driver_identity"); }} className="mt-2 w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3.5 text-sm">
                {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.service_type.toUpperCase()} · {vehicle.make} {vehicle.model} · {vehicle.plate_number}</option>)}
              </select>
            </label>
            <label className="block text-sm font-bold">{t.type}
              <select value={documentType} onChange={(event) => setDocumentType(event.target.value)} className="mt-2 w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3.5 text-sm">
                {availableTypes.map((type) => <option key={type} value={type}>{t.types[type as keyof typeof t.types]}</option>)}
              </select>
            </label>
            {needsExpiry && <label className="block text-sm font-bold">{t.expires}
              <input type="date" value={expiresOn} min={new Date().toISOString().slice(0, 10)} onChange={(event) => setExpiresOn(event.target.value)} required className="mt-2 block w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3.5 text-sm" />
            </label>}
            {mayBeIndefinite && <div className="grid gap-3">
              {!noExpiry && <label className="block text-sm font-bold">{t.expires}
                <input type="date" value={expiresOn} min={new Date().toISOString().slice(0, 10)} onChange={(event) => setExpiresOn(event.target.value)} required className="mt-2 block w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3.5 text-sm" />
              </label>}
              <label className="flex items-center gap-3 rounded-xl border border-[#E8D9D4] bg-white px-4 py-3 text-sm font-bold">
                <input type="checkbox" checked={noExpiry} onChange={(event) => { setNoExpiry(event.target.checked); if (event.target.checked) setExpiresOn(""); }} className="h-5 w-5 accent-[#E2001A]" />
                {pick(language, { es: "Sin fecha de caducidad", en: "No expiry date", ru: "Бессрочный документ", fr: "Sans date d’expiration", de: "Ohne Ablaufdatum", it: "Senza scadenza", zh: "无到期日", nl: "Geen vervaldatum", no: "Ingen utløpsdato" })}
              </label>
            </div>}
            <label className="block text-sm font-bold">{t.file}
              <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => setFile(event.target.files?.[0] || null)} required className="mt-2 block w-full rounded-xl border border-[#E8D9D4] bg-white p-3 text-sm" />
            </label>
            <button type="submit" disabled={busy || !file} className="w-full ty-btn ty-btn-primary text-[17px]">{busy ? t.uploading : t.upload}</button>
            {message && <p role="status" className="rounded-xl bg-[#FFF4C2] p-4 text-sm leading-6 text-[#B8000F]">{message}</p>}
          </form>
          <div className="mt-9 border-t border-[#F2E7E3] pt-6">
            <h2 className="text-lg font-extrabold">{pick(language, { es: "Documentos enviados", en: "Submitted documents", ru: "Отправленные документы", fr: "Documents envoyés", de: "Gesendete Dokumente", it: "Documenti inviati", zh: "已提交的证件", nl: "Verstuurde documenten", no: "Innsendte dokumenter" })}</h2>
            {documents.length === 0 ? <p className="mt-3 text-sm text-[#64766f]">{t.noDocs}</p> : <ul className="mt-4 space-y-3">
              {documents.map((document) => <li key={document.id} className="rounded-xl border border-[#E8D9D4] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold">{t.types[document.document_type as keyof typeof t.types] || document.document_type}</p>
                  <span className="rounded-full bg-[#FFF4C2] px-3 py-1 text-xs font-bold">{document.review_status === "approved" ? t.approved : document.review_status === "rejected" ? t.rejected : t.pending}</span>
                </div>
                {document.review_notes && <p className="mt-2 text-xs text-[#8B7774]">{document.review_notes}</p>}
              </li>)}
            </ul>}
          </div>
        </>}
        <Link href="/driver" className="mt-8 inline-block text-sm font-bold text-[#E2001A] hover:underline">← {t.back}</Link>
      </section>
    </TaxiyaShell>
  );
}

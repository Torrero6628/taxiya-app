import { type TaxiyaLanguage } from "./languages";
export type DocLanguage = TaxiyaLanguage;

export type AlertRow = { alert_type: string; expires_on: string; created_at?: string; documents?: { id?: string; document_type?: string } | null; document_id?: string };
export type SuspensionRow = { reason: string; lifted_at: string | null; ends_at: string | null };

const DOC_NAMES: Record<string, Record<DocLanguage, string>> = {
  driving_license: { es: "carnet de conducir", en: "driving licence", ru: "водительские права", fr: "permis de conduire", de: "Führerschein", it: "patente di guida", zh: "驾驶证", nl: "rijbewijs", no: "førerkort" },
  dgt_driver_record: { es: "certificado de la DGT", en: "DGT driver record", ru: "справка DGT", fr: "relevé DGT", de: "DGT-Fahrerauszug", it: "certificato conducente DGT", zh: "DGT 驾驶记录", nl: "DGT-uittreksel", no: "DGT-førerutskrift" },
  insurance: { es: "seguro", en: "insurance", ru: "страховка", fr: "assurance", de: "Versicherung", it: "assicurazione", zh: "保险", nl: "verzekering", no: "forsikring" },
  itv: { es: "ITV", en: "ITV", ru: "ITV", fr: "ITV", de: "ITV", it: "ITV", zh: "ITV 车检", nl: "ITV-keuring", no: "ITV-kontroll" },
  taxi_license: { es: "licencia de taxi", en: "taxi licence", ru: "лицензия такси", fr: "licence de taxi", de: "Taxilizenz", it: "licenza taxi", zh: "出租车执照", nl: "taxivergunning", no: "taxiløyve" },
  vtc_authorization: { es: "autorización VTC", en: "VTC authorisation", ru: "разрешение VTC", fr: "autorisation VTC", de: "VTC-Genehmigung", it: "autorizzazione VTC", zh: "VTC 许可", nl: "VTC-vergunning", no: "VTC-løyve" },
};

const SOON: Record<DocLanguage, (doc: string, days: number) => string> = {
  es: (doc, days) => (days <= 0 ? `Tu ${doc} caduca hoy. Súbelo renovado.` : days <= 1 ? `Tu ${doc} caduca mañana. Súbelo renovado.` : `Tu ${doc} caduca en ${days} días. Súbelo renovado.`),
  en: (doc, days) => (days <= 0 ? `Your ${doc} expires today. Upload the renewed one.` : days <= 1 ? `Your ${doc} expires tomorrow. Upload the renewed one.` : `Your ${doc} expires in ${days} days. Upload the renewed one.`),
  ru: (doc, days) => (days <= 0 ? `Документ «${doc}» истекает сегодня. Загрузите новый.` : days <= 1 ? `Документ «${doc}» истекает завтра. Загрузите новый.` : `Документ «${doc}» истекает через ${days} дн. Загрузите новый.`),
  fr: (doc, days) => (days <= 0 ? `Votre ${doc} expire aujourd'hui. Téléversez le renouvelé.` : days <= 1 ? `Votre ${doc} expire demain. Téléversez le renouvelé.` : `Votre ${doc} expire dans ${days} jours. Téléversez le renouvelé.`), de: (doc, days) => (days <= 0 ? `Dein Dokument „${doc}“ läuft heute ab. Lade das erneuerte hoch.` : days <= 1 ? `Dein Dokument „${doc}“ läuft morgen ab. Lade das erneuerte hoch.` : `Dein Dokument „${doc}“ läuft in ${days} Tagen ab. Lade das erneuerte hoch.`), it: (doc, days) => (days <= 0 ? `Il documento «${doc}» scade oggi. Carica quello rinnovato.` : days <= 1 ? `Il documento «${doc}» scade domani. Carica quello rinnovato.` : `Il documento «${doc}» scade tra ${days} giorni. Carica quello rinnovato.`), zh: (doc, days) => (days <= 0 ? `你的${doc}今天到期，请上传更新后的文件。` : days <= 1 ? `你的${doc}明天到期，请上传更新后的文件。` : `你的${doc}将在 ${days} 天后到期，请上传更新后的文件。`), nl: (doc, days) => (days <= 0 ? `Document: ${doc} verloopt vandaag. Upload het nieuwe.` : days <= 1 ? `Document: ${doc} verloopt morgen. Upload het nieuwe.` : `Document: ${doc} verloopt over ${days} dagen. Upload het nieuwe.`), no: (doc, days) => (days <= 0 ? `Dokument: ${doc} utløper i dag. Last opp det nye.` : days <= 1 ? `Dokument: ${doc} utløper i morgen. Last opp det nye.` : `Dokument: ${doc} utløper om ${days} dager. Last opp det nye.`),
};

const EXPIRED: Record<DocLanguage, (doc: string, left: number) => string> = {
  es: (doc, left) => (left > 0 ? `Tu ${doc} ha caducado: no recibes viajes hasta renovarlo. Te quedan ${left} ${left === 1 ? "día" : "días"} para subir uno nuevo.` : `Tu ${doc} ha caducado y el plazo de 7 días ha terminado. Sube uno nuevo para volver.`),
  en: (doc, left) => (left > 0 ? `Your ${doc} has expired: you will not get trips until you renew it. You have ${left} ${left === 1 ? "day" : "days"} to upload a new one.` : `Your ${doc} expired and the 7-day period is over. Upload a new one to come back.`),
  ru: (doc, left) => (left > 0 ? `Документ «${doc}» истёк: заказы не приходят, пока вы его не обновите. Осталось ${left} дн. на загрузку нового.` : `Документ «${doc}» истёк, 7 дней прошли. Загрузите новый, чтобы вернуться.`),
  fr: (doc, left) => (left > 0 ? `Votre ${doc} a expiré : pas de courses tant qu'il n'est pas renouvelé. Il vous reste ${left} ${left === 1 ? "jour" : "jours"} pour en téléverser un nouveau.` : `Votre ${doc} a expiré et le délai de 7 jours est terminé. Téléversez-en un nouveau pour revenir.`), de: (doc, left) => (left > 0 ? `Dein Dokument „${doc}“ ist abgelaufen: Bis zur Erneuerung erhältst du keine Fahrten. Du hast noch ${left} ${left === 1 ? "Tag" : "Tage"}, um ein neues hochzuladen.` : `Dein Dokument „${doc}“ ist abgelaufen und die 7-Tage-Frist ist vorbei. Lade ein neues hoch, um zurückzukehren.`), it: (doc, left) => (left > 0 ? `Il documento «${doc}» è scaduto: non riceverai corse finché non lo rinnovi. Hai ${left} ${left === 1 ? "giorno" : "giorni"} per caricarne uno nuovo.` : `Il documento «${doc}» è scaduto e il periodo di 7 giorni è terminato. Caricane uno nuovo per tornare attivo.`), zh: (doc, left) => (left > 0 ? `你的${doc}已过期：更新前将无法接单。你还有 ${left} 天时间上传新文件。` : `你的${doc}已过期，7 天宽限期已结束。请上传新文件以恢复接单。`), nl: (doc, left) => (left > 0 ? `Document: ${doc} is verlopen: je krijgt geen ritten totdat je het vernieuwt. Je hebt ${left} ${left === 1 ? "dag" : "dagen"} om een nieuw document te uploaden.` : `Document: ${doc} is verlopen en de termijn van 7 dagen is voorbij. Upload een nieuw document om terug te komen.`), no: (doc, left) => (left > 0 ? `Dokument: ${doc} er utløpt: du får ingen turer før du fornyer. Du har ${left} ${left === 1 ? "dag" : "dager"} på å laste opp et nytt.` : `Dokument: ${doc} er utløpt, og fristen på 7 dager er over. Last opp et nytt for å komme tilbake.`),
};

export const SUSPENDED_TEXT: Record<DocLanguage, string> = {
  es: "Tu cuenta está en pausa porque faltan documentos vigentes. Sube los documentos nuevos y la administración los revisará. Tu cuenta no se elimina.",
  en: "Your account is paused because current documents are missing. Upload the new documents and the administration will review them. Your account is not deleted.",
  ru: "Ваш аккаунт на паузе: нет действующих документов. Загрузите новые документы, администрация их проверит. Аккаунт не удаляется.",
  fr: "Votre compte est en pause car des documents valides manquent. Téléversez les nouveaux documents, l'administration les vérifiera. Votre compte n'est pas supprimé.", de: "Dein Konto ist pausiert, weil gültige Dokumente fehlen. Lade die neuen Dokumente hoch, die Verwaltung prüft sie. Dein Konto wird nicht gelöscht.", it: "Il tuo account è in pausa perché mancano documenti validi. Carica i nuovi documenti e l'amministrazione li verificherà. Il tuo account non viene eliminato.", zh: "由于缺少有效证件，你的账户已暂停。请上传新证件，管理员将进行审核。你的账户不会被删除。", nl: "Je account staat op pauze omdat geldige documenten ontbreken. Upload de nieuwe documenten; de administratie controleert ze. Je account wordt niet verwijderd.", no: "Kontoen er satt på pause fordi gyldige dokumenter mangler. Last opp de nye, så kontrollerer administrasjonen dem. Kontoen slettes ikke.",
};

const GRACE_DAYS = 7;

function daysBetween(fromIso: string, today: string): number {
  return Math.round((Date.parse(fromIso + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86_400_000);
}

// One line per document (the most urgent), most urgent first. "today" is a YYYY-MM-DD string (Europe/Madrid).
export function describeDocumentAlerts(alerts: AlertRow[], today: string, language: DocLanguage): string[] {
  const byDocument = new Map<string, { text: string; urgency: number }>();
  for (const alert of alerts) {
    const type = alert.documents?.document_type || "";
    const name = DOC_NAMES[type]?.[language];
    if (!name) continue;
    const key = alert.documents?.id || alert.document_id || type + alert.expires_on;
    const days = daysBetween(alert.expires_on, today);
    let text: string;
    let urgency: number;
    if (alert.alert_type === "expired" || days < 0) {
      // expires_on is the last valid day. The day after it is day 1 of 7; the account is paused on the 8th day after expiry.
      const left = GRACE_DAYS + 1 + days; // days is negative when expired
      text = EXPIRED[language](name, Math.max(0, left));
      urgency = 1000 - Math.max(0, left);
    } else {
      text = SOON[language](name, days);
      urgency = 100 - days;
    }
    const current = byDocument.get(key);
    if (!current || urgency > current.urgency) byDocument.set(key, { text, urgency });
  }
  return [...byDocument.values()].sort((a, b) => b.urgency - a.urgency).map((item) => item.text);
}

export function hasActiveDocumentSuspension(rows: SuspensionRow[], nowMs: number): boolean {
  return rows.some((row) => row.reason === "expired_documents" && !row.lifted_at && (!row.ends_at || Date.parse(row.ends_at) > nowMs));
}

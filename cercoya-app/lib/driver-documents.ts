import type { TaxiyaLanguage } from "@/lib/use-taxiya-language";

type Text = Record<TaxiyaLanguage, string>;

// The hosting platform rejects request bodies above 4.5 MB, so a file must stay safely below that.
export const MAX_UPLOAD_BYTES = 4_000_000;
const MAX_IMAGE_SIDE = 2200;

export const TOO_LARGE: Text = {
  es: "El archivo pesa demasiado (máximo 4 MB). Haz una foto del documento en vez de subir el PDF.",
  en: "The file is too large (maximum 4 MB). Take a photo of the document instead of uploading the PDF.",
  ru: "Файл слишком большой (максимум 4 МБ). Сфотографируй документ вместо загрузки PDF.",
  fr: "Le fichier est trop volumineux (4 Mo maximum). Prenez une photo du document au lieu d’envoyer le PDF.",
  de: "Die Datei ist zu groß (maximal 4 MB). Fotografiere das Dokument, statt das PDF hochzuladen.",
  it: "Il file è troppo grande (massimo 4 MB). Scatta una foto del documento invece di caricare il PDF.",
  zh: "文件过大（最大 4 MB）。请拍摄证件照片，不要上传 PDF。", nl: "Het bestand is te groot (maximaal 4 MB). Maak een foto van het document in plaats van de PDF te uploaden.", no: "Filen er for stor (maks 4 MB). Ta bilde av dokumentet i stedet for å laste opp PDF-en.",
};

const BAD_FORMAT: Text = {
  es: "Ese archivo no se puede abrir. Usa una foto JPG o PNG, o un PDF.",
  en: "That file cannot be opened. Use a JPG or PNG photo, or a PDF.",
  ru: "Этот файл не открывается. Используй фото JPG или PNG либо PDF.",
  fr: "Ce fichier ne peut pas être ouvert. Utilisez une photo JPG ou PNG, ou un PDF.",
  de: "Diese Datei lässt sich nicht öffnen. Nutze ein JPG- oder PNG-Foto oder ein PDF.",
  it: "Questo file non si apre. Usa una foto JPG o PNG, oppure un PDF.",
  zh: "无法打开该文件。请使用 JPG 或 PNG 照片，或 PDF。", nl: "Dat bestand kan niet worden geopend. Gebruik een foto (JPG of PNG) of een PDF.", no: "Filen kan ikke åpnes. Bruk et bilde (JPG eller PNG) eller en PDF.",
};
const EXPIRED: Text = {
  es: "Este documento está caducado. Sube uno vigente.", en: "This document has expired. Upload a current one.",
  ru: "Срок этого документа истёк. Загрузи действующий.", fr: "Ce document est expiré. Envoyez-en un valide.",
  de: "Dieses Dokument ist abgelaufen. Lade ein gültiges hoch.", it: "Questo documento è scaduto. Caricane uno valido.",
  zh: "该证件已过期。请上传有效证件。", nl: "Dit document is verlopen. Upload een geldig document.", no: "Dokumentet er utløpt. Last opp et gyldig.",
};
const CHECK_DATE: Text = {
  es: "Revisa la fecha de caducidad.", en: "Check the expiry date.", ru: "Проверь срок действия.",
  fr: "Vérifiez la date d’expiration.", de: "Prüfe das Ablaufdatum.", it: "Controlla la data di scadenza.", zh: "请检查到期日期。", nl: "Controleer de vervaldatum.", no: "Sjekk utløpsdatoen.",
};
const SIGN_IN_AGAIN: Text = {
  es: "Tu sesión ha terminado. Inicia sesión de nuevo.", en: "Your session has ended. Sign in again.",
  ru: "Сессия закончилась. Войди заново.", fr: "Votre session est terminée. Reconnectez-vous.",
  de: "Deine Sitzung ist abgelaufen. Melde dich erneut an.", it: "La sessione è terminata. Accedi di nuovo.", zh: "会话已结束。请重新登录。", nl: "Je sessie is beëindigd. Log opnieuw in.", no: "Økten er avsluttet. Logg inn på nytt.",
};
const NOT_DRIVER: Text = {
  es: "Esta cuenta es de pasajero. Crea una cuenta de conductor con otro correo.",
  en: "This is a passenger account. Create a driver account with another email.",
  ru: "Это аккаунт пассажира. Создай аккаунт водителя на другую почту.",
  fr: "Ce compte est un compte passager. Créez un compte chauffeur avec un autre e-mail.",
  de: "Das ist ein Fahrgastkonto. Erstelle ein Fahrerkonto mit einer anderen E-Mail.",
  it: "Questo è un account passeggero. Crea un account conducente con un’altra e-mail.",
  zh: "这是乘客账户。请用其他邮箱创建司机账户。", nl: "Dit is een passagiersaccount. Maak een chauffeursaccount aan met een ander e-mailadres.", no: "Dette er en passasjerkonto. Opprett en sjåførkonto med en annen e-post.",
};

/** The API answers in English; drivers must read the problem in their own language. */
export function documentErrorText(status: number, serverMessage: string, language: TaxiyaLanguage, fallback: string) {
  if (status === 413) return TOO_LARGE[language];
  if (status === 401) return SIGN_IN_AGAIN[language];
  if (status === 403) return NOT_DRIVER[language];
  if (status === 422 || /expired/i.test(serverMessage)) return EXPIRED[language];
  if (/expiry date/i.test(serverMessage)) return CHECK_DATE[language];
  if (/file format|PDF, JPG/i.test(serverMessage)) return BAD_FORMAT[language];
  return fallback;
}

/** Phone photos are often 5-12 MB. Shrink them in the browser; PDFs are sent untouched. */
export async function prepareUpload(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= 1_500_000) return file;
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.88, 0.75, 0.6]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= MAX_UPLOAD_BYTES) return blob.size < file.size ? new File([blob], "documento.jpg", { type: "image/jpeg" }) : file;
    }
    return file;
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(url);
  }
}

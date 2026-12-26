import type { TaxiyaLanguage } from "./languages";
// Server messages for ride requests are written in English; the passenger always sees them in their own language.
type Lang = TaxiyaLanguage;
type Texts = Record<Lang, string>;

const MESSAGES: Array<[string, Texts]> = [
  ["Only passenger accounts can request a ride.", {
    es: "Has entrado como conductor. Para pedir un taxi, entra con una cuenta de pasajero.",
    en: "You are signed in as a driver. To order a taxi, sign in with a passenger account.",
    ru: "Вы вошли как водитель. Чтобы заказать такси, войдите как пассажир.",
    fr: "Vous êtes connecté comme chauffeur. Pour commander un taxi, connectez-vous avec un compte passager.",
    de: "Du bist als Fahrer angemeldet. Um ein Taxi zu bestellen, melde dich mit einem Fahrgastkonto an.",
    it: "Hai effettuato l'accesso come autista. Per chiamare un taxi, accedi con un account passeggero.",
    zh: "您以司机身份登录。要叫出租车，请使用乘客账户登录。", nl: "Je bent ingelogd als chauffeur. Log in met een passagiersaccount om een taxi te bestellen.", no: "Du er logget inn som sjåfør. Logg inn med en passasjerkonto for å bestille taxi." }],
  ["Authentication required.", {
    es: "Inicia sesión para pedir un taxi.", en: "Sign in to order a taxi.", ru: "Войдите, чтобы заказать такси.",
    fr: "Connectez-vous pour commander un taxi.", de: "Melde dich an, um ein Taxi zu bestellen.",
    it: "Accedi per chiamare un taxi.", zh: "请登录后叫车。", nl: "Log in om een taxi te bestellen.", no: "Logg inn for å bestille taxi." }],
  ["Your session is invalid.", {
    es: "Tu sesión ha caducado. Vuelve a iniciar sesión.", en: "Your session has expired. Please sign in again.",
    ru: "Сеанс истёк. Войдите снова.", fr: "Votre session a expiré. Reconnectez-vous.",
    de: "Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.", it: "La sessione è scaduta. Accedi di nuovo.",
    zh: "会话已过期，请重新登录。", nl: "Je sessie is verlopen. Log opnieuw in.", no: "Økten er utløpt. Logg inn på nytt." }],
  ["Finish your current trip before requesting a new one.", {
    es: "Ya tienes un viaje en curso. Termínalo antes de pedir otro.", en: "You already have a trip in progress. Finish it before ordering another.",
    ru: "У вас уже есть текущая поездка. Завершите её, прежде чем заказывать новую.", fr: "Vous avez déjà un trajet en cours. Terminez-le avant d'en commander un autre.",
    de: "Du hast bereits eine laufende Fahrt. Beende sie, bevor du eine neue bestellst.", it: "Hai già un viaggio in corso. Completalo prima di chiederne un altro.",
    zh: "您已有进行中的行程，请先完成再叫新车。", nl: "Je hebt al een rit bezig. Rond die eerst af.", no: "Du har allerede en pågående tur. Fullfør den først." }],
  ["The selected province does not match the pickup GPS position.", {
    es: "La provincia elegida no coincide con tu ubicación GPS. Revisa la provincia.", en: "The chosen province does not match your GPS location. Check the province.",
    ru: "Выбранная провинция не совпадает с вашим местоположением. Проверьте провинцию.", fr: "La province choisie ne correspond pas à votre position GPS.",
    de: "Die gewählte Provinz passt nicht zu deinem GPS-Standort.", it: "La provincia scelta non corrisponde alla tua posizione GPS.",
    zh: "所选省份与您的GPS位置不符，请检查省份。", nl: "De gekozen provincie klopt niet met je gps-locatie. Controleer de provincie.", no: "Valgt provins stemmer ikke med GPS-posisjonen din. Sjekk provinsen." }],
  ["The pickup GPS position could not be matched to a Spanish province.", {
    es: "Tu ubicación no está en España o no se pudo reconocer. Pulsa el botón GPS otra vez.", en: "Your location is not in Spain or could not be recognised. Press the GPS button again.",
    ru: "Ваше местоположение не в Испании или не распознано. Нажмите кнопку GPS ещё раз.", fr: "Votre position n'est pas en Espagne ou n'a pas été reconnue. Appuyez à nouveau sur GPS.",
    de: "Dein Standort ist nicht in Spanien oder wurde nicht erkannt. Drücke erneut auf GPS.", it: "La tua posizione non è in Spagna o non è stata riconosciuta. Premi di nuovo GPS.",
    zh: "您的位置不在西班牙或无法识别，请再次点击GPS。", nl: "Je locatie ligt niet in Spanje of werd niet herkend. Druk opnieuw op de gps-knop.", no: "Posisjonen din er ikke i Spania eller ble ikke gjenkjent. Trykk på GPS-knappen igjen." }],
  ["Check the pickup, destination, province and GPS position.", {
    es: "Revisa el origen, el destino, la provincia y el GPS.", en: "Check the pickup, destination, province and GPS.",
    ru: "Проверьте адрес подачи, адрес назначения, провинцию и GPS.", fr: "Vérifiez le départ, la destination, la province et le GPS.",
    de: "Prüfe Abholort, Ziel, Provinz und GPS.", it: "Controlla partenza, destinazione, provincia e GPS.",
    zh: "请检查上车点、目的地、省份和GPS。", nl: "Controleer de ophaalplek, bestemming, provincie en gps.", no: "Sjekk hentested, reisemål, provins og GPS." }],
  ["Choose card (driver's terminal) or cash.", {
    es: "Elige tarjeta o efectivo.", en: "Choose card or cash.", ru: "Выберите карту или наличные.",
    fr: "Choisissez carte ou espèces.", de: "Wähle Karte oder Bargeld.", it: "Scegli carta o contanti.", zh: "请选择刷卡或现金。", nl: "Kies kaart of contant.", no: "Velg kort eller kontant." }],
  ["Please rate your previous trip (1-5 stars) before requesting a new one.", {
    es: "Valora tu viaje anterior (1-5 estrellas) antes de pedir otro.", en: "Rate your previous trip (1-5 stars) before ordering another.",
    ru: "Оцените прошлую поездку (1–5 звёзд), прежде чем заказывать новую.", fr: "Notez votre trajet précédent (1 à 5 étoiles) avant d'en commander un autre.",
    de: "Bewerte deine letzte Fahrt (1–5 Sterne), bevor du eine neue bestellst.", it: "Valuta il viaggio precedente (1-5 stelle) prima di chiederne un altro.",
    zh: "请先为上一次行程评分（1-5星）。", nl: "Beoordeel eerst je vorige rit (1-5 sterren).", no: "Vurder forrige tur (1-5 stjerner) før du bestiller en ny." }],
];

export function translateBookingError(message: string | undefined, language: Lang, fallback: string) {
  if (!message) return fallback;
  const found = MESSAGES.find(([english]) => english === message);
  if (found) return found[1][language];
  // Any other English server message is replaced by the general error in the passenger's language.
  return /^[\x00-\x7F]+$/.test(message) && language !== "en" ? fallback : message;
}

import type { TaxiyaLanguage } from "@/lib/use-taxiya-language";

type Key = "none" | "requested" | "accepted" | "driver_arriving" | "in_progress" | "rate" | "done";
type Step = { title: string; text: string };

const S: Record<Key, Record<TaxiyaLanguage, Step>> = {
  none: {
    es: { title: "Pide tu taxi", text: "Pulsa el botón rojo, escribe a dónde vas y pulsa «Pedir Taxi»." },
    en: { title: "Book your taxi", text: "Press the red button, type where you are going and press «Request taxi»." },
    ru: { title: "Закажи такси", text: "Нажми красную кнопку, напиши, куда едешь, и нажми «Заказать такси»." },
    fr: { title: "Commandez votre taxi", text: "Appuyez sur le bouton rouge, indiquez votre destination et appuyez sur «Commander»." },
    de: { title: "Taxi bestellen", text: "Drücke den roten Knopf, gib dein Ziel ein und drücke «Taxi bestellen»." },
    it: { title: "Prenota il taxi", text: "Premi il pulsante rosso, scrivi dove vai e premi «Chiama taxi»." },
    zh: { title: "叫车", text: "点击红色按钮，输入目的地，然后点击「叫车」。" }, nl: { title: "Bestel je taxi", text: "Druk op de rode knop, typ waar je heen gaat en druk op «Taxi bestellen»." }, no: { title: "Bestill taxien din", text: "Trykk på den røde knappen, skriv hvor du skal og trykk «Bestill taxi»." },
  },
  requested: {
    es: { title: "Buscando un taxi…", text: "Espera aquí y no cierres esta página. Te avisaremos cuando un conductor acepte." },
    en: { title: "Looking for a taxi…", text: "Wait here and keep this page open. We will tell you when a driver accepts." },
    ru: { title: "Ищем такси…", text: "Подожди и не закрывай эту страницу. Мы сообщим, когда водитель примет заказ." },
    fr: { title: "Recherche d’un taxi…", text: "Patientez et gardez cette page ouverte. Nous vous préviendrons dès qu’un chauffeur accepte." },
    de: { title: "Taxi wird gesucht…", text: "Warte hier und lass die Seite offen. Wir melden uns, sobald ein Fahrer annimmt." },
    it: { title: "Cerchiamo un taxi…", text: "Attendi e non chiudere la pagina. Ti avviseremo quando un autista accetta." },
    zh: { title: "正在寻找出租车…", text: "请在此等待，不要关闭页面。司机接单后会通知你。" }, nl: { title: "Taxi zoeken…", text: "Wacht hier en houd deze pagina open. We laten het weten zodra een chauffeur accepteert." }, no: { title: "Leter etter taxi…", text: "Vent her og hold siden åpen. Vi sier fra når en sjåfør godtar." },
  },
  accepted: {
    es: { title: "¡Taxi asignado!", text: "Un conductor ha aceptado tu viaje. Ve al punto de recogida." },
    en: { title: "Taxi assigned!", text: "A driver accepted your ride. Go to the pickup point." },
    ru: { title: "Заказ принят водителем", text: "Иди к месту посадки." },
    fr: { title: "Taxi attribué !", text: "Un chauffeur a accepté. Rendez-vous au point de départ." },
    de: { title: "Taxi zugewiesen!", text: "Ein Fahrer hat angenommen. Geh zum Abholort." },
    it: { title: "Taxi assegnato!", text: "Un autista ha accettato. Vai al punto di partenza." },
    zh: { title: "已派车！", text: "司机已接单，请前往上车点。" }, nl: { title: "Taxi gevonden!", text: "Een chauffeur heeft je rit geaccepteerd. Ga naar de ophaalplek." }, no: { title: "Taxi funnet!", text: "En sjåfør har godtatt turen. Gå til hentestedet." },
  },
  driver_arriving: {
    es: { title: "El taxi viene hacia ti", text: "Mira el mapa abajo. Espera en el punto de recogida." },
    en: { title: "Your taxi is on the way", text: "See the map below. Wait at the pickup point." },
    ru: { title: "Такси едет к тебе", text: "Смотри карту ниже. Жди на месте посадки." },
    fr: { title: "Votre taxi arrive", text: "Regardez la carte ci-dessous. Attendez au point de départ." },
    de: { title: "Dein Taxi kommt", text: "Sieh dir die Karte unten an. Warte am Abholort." },
    it: { title: "Il taxi sta arrivando", text: "Guarda la mappa qui sotto. Aspetta al punto di partenza." },
    zh: { title: "出租车正在赶来", text: "查看下方地图，在上车点等候。" }, nl: { title: "Je taxi is onderweg", text: "Kijk op de kaart hieronder. Wacht op de ophaalplek." }, no: { title: "Taxien er på vei", text: "Se kartet under. Vent på hentestedet." },
  },
  in_progress: {
    es: { title: "¡Buen viaje!", text: "Al llegar, paga al conductor en el coche con tarjeta o efectivo." },
    en: { title: "Enjoy your ride!", text: "On arrival, pay the driver in the car by card or cash." },
    ru: { title: "Хорошей поездки!", text: "На месте заплати водителю в машине картой или наличными." },
    fr: { title: "Bon trajet !", text: "À l’arrivée, payez le chauffeur dans la voiture par carte ou en espèces." },
    de: { title: "Gute Fahrt!", text: "Bezahle am Ziel im Auto mit Karte oder bar." },
    it: { title: "Buon viaggio!", text: "All’arrivo paga l’autista in auto con carta o contanti." },
    zh: { title: "祝旅途愉快！", text: "到达后在车内用银行卡或现金付款给司机。" }, nl: { title: "Goede reis!", text: "Betaal de chauffeur bij aankomst in de auto, met kaart of contant." }, no: { title: "God tur!", text: "Betal sjåføren i bilen ved ankomst, med kort eller kontant." },
  },
  rate: {
    es: { title: "Valora tu viaje", text: "Pon de 1 a 5 estrellas abajo. Sin valorar no podrás pedir otro taxi." },
    en: { title: "Rate your ride", text: "Give 1 to 5 stars below. You need to rate before booking again." },
    ru: { title: "Оцени поездку", text: "Поставь от 1 до 5 звёзд ниже. Без оценки новый заказ не пройдёт." },
    fr: { title: "Notez votre trajet", text: "Donnez 1 à 5 étoiles ci-dessous. La note est nécessaire pour commander à nouveau." },
    de: { title: "Fahrt bewerten", text: "Gib unten 1 bis 5 Sterne. Ohne Bewertung keine neue Bestellung." },
    it: { title: "Valuta la corsa", text: "Dai da 1 a 5 stelle qui sotto. Senza valutazione non puoi prenotare di nuovo." },
    zh: { title: "评价行程", text: "在下方给 1 到 5 星。评价后才能再次叫车。" }, nl: { title: "Beoordeel je rit", text: "Geef hieronder 1 tot 5 sterren. Dat is nodig voordat je weer kunt bestellen." }, no: { title: "Vurder turen", text: "Gi 1 til 5 stjerner under. Du må vurdere før du kan bestille igjen." },
  },
  done: {
    es: { title: "Todo listo", text: "Gracias por viajar con TAXIYA. Puedes pedir otro taxi cuando quieras." },
    en: { title: "All done", text: "Thanks for riding with TAXIYA. Book another taxi any time." },
    ru: { title: "Всё готово", text: "Спасибо, что ездишь с TAXIYA. Можно заказать новое такси в любой момент." },
    fr: { title: "C’est terminé", text: "Merci d’avoir voyagé avec TAXIYA. Commandez un autre taxi quand vous voulez." },
    de: { title: "Alles erledigt", text: "Danke, dass du mit TAXIYA fährst. Bestelle jederzeit ein neues Taxi." },
    it: { title: "Tutto fatto", text: "Grazie per aver viaggiato con TAXIYA. Prenota un altro taxi quando vuoi." },
    zh: { title: "完成", text: "感谢乘坐 TAXIYA。随时可以再次叫车。" }, nl: { title: "Klaar", text: "Bedankt voor je rit met TAXIYA. Bestel een nieuwe taxi wanneer je wilt." }, no: { title: "Ferdig", text: "Takk for at du reiste med TAXIYA. Bestill en ny taxi når du vil." },
  },
};

export const PAID_IN_CAR: Record<TaxiyaLanguage, string> = { es: "Pagado en el coche", en: "Paid in the car", ru: "Оплачено в машине", fr: "Payé dans la voiture", de: "Im Auto bezahlt", it: "Pagato in auto", zh: "已在车内付款", nl: "Betaald in de auto", no: "Betalt i bilen" };
export const BOOK_BUTTON: Record<TaxiyaLanguage, string> = { es: "Pedir Taxi", en: "Request taxi", ru: "Заказать такси", fr: "Commander", de: "Taxi bestellen", it: "Chiama taxi", zh: "叫车", nl: "Taxi bestellen", no: "Bestill taxi" };

export function passengerStep(key: Key, lang: TaxiyaLanguage): Step { return S[key][lang] || S[key].es; }
export type PassengerStepKey = Key;

export const DRIVER_CANCELLED: Record<TaxiyaLanguage, { text: string; button: string }> = {
  es: { text: "El conductor no puede llegar y ha cancelado. No pagas nada.", button: "Pedir otro taxi" },
  en: { text: "The driver can't make it and cancelled. You pay nothing.", button: "Order another taxi" },
  ru: { text: "Водитель не может приехать и отменил поездку. Платить ничего не нужно.", button: "Заказать другое такси" },
  fr: { text: "Le chauffeur ne peut pas venir et a annulé. Vous ne payez rien.", button: "Commander un autre taxi" },
  de: { text: "Der Fahrer kann nicht kommen und hat storniert. Du zahlst nichts.", button: "Anderes Taxi bestellen" },
  it: { text: "L’autista non può arrivare e ha annullato. Non paghi nulla.", button: "Chiama un altro taxi" },
  zh: { text: "司机无法前来，已取消行程。你无需付款。", button: "重新叫车" }, nl: { text: "De chauffeur kan niet komen en heeft geannuleerd. Je betaalt niets.", button: "Andere taxi bestellen" }, no: { text: "Sjåføren kan ikke komme og har avbestilt. Du betaler ingenting.", button: "Bestill en annen taxi" },
};

/** After this long without a driver the passenger is told honestly that nobody is free nearby. */
export const SEARCH_PATIENCE_MS = 3 * 60 * 1000;
export const NO_TAXI_YET: Record<TaxiyaLanguage, { title: string; text: string }> = {
  es: { title: "Todavía no hay taxi libre", text: "Seguimos buscando. Si tienes prisa, cancela abajo y pide otra vez, o busca otro taxi." },
  en: { title: "No free taxi yet", text: "We keep looking. In a hurry? Cancel below and order again, or find another taxi." },
  ru: { title: "Свободного такси пока нет", text: "Мы продолжаем искать. Если спешишь, отмени ниже и закажи ещё раз или найди другое такси." },
  fr: { title: "Pas encore de taxi libre", text: "Nous cherchons toujours. Pressé ? Annulez ci-dessous et recommandez, ou trouvez un autre taxi." },
  de: { title: "Noch kein freies Taxi", text: "Wir suchen weiter. Eilig? Storniere unten und bestelle neu, oder such dir ein anderes Taxi." },
  it: { title: "Ancora nessun taxi libero", text: "Continuiamo a cercare. Hai fretta? Annulla qui sotto e riprova, oppure cerca un altro taxi." },
  zh: { title: "暂时没有空闲的出租车", text: "我们仍在寻找。如果赶时间，请在下方取消后重新叫车，或另找出租车。" }, nl: { title: "Nog geen vrije taxi", text: "We blijven zoeken. Haast? Annuleer hieronder en bestel opnieuw, of zoek een andere taxi." }, no: { title: "Ingen ledig taxi ennå", text: "Vi leter videre. Har du det travelt? Avbestill under og bestill på nytt, eller finn en annen taxi." },
};
export const TAXI_DETAILS: Record<TaxiyaLanguage, { title: string; licence: string }> = {
  es: { title: "Tu taxi", licence: "Licencia" }, en: { title: "Your taxi", licence: "Licence" }, ru: { title: "Твоё такси", licence: "Лицензия" },
  fr: { title: "Votre taxi", licence: "Licence" }, de: { title: "Dein Taxi", licence: "Lizenz" }, it: { title: "Il tuo taxi", licence: "Licenza" }, zh: { title: "你的出租车", licence: "执照" }, nl: { title: "Jouw taxi", licence: "Vergunning" }, no: { title: "Taxien din", licence: "Løyve" },
};

import type { TaxiyaLanguage } from "@/lib/use-taxiya-language";

type Key = "none" | "requested" | "accepted" | "driver_arriving" | "in_progress" | "rate" | "done";
type Step = { title: string; text: string };

const S: Record<Key, Record<TaxiyaLanguage, Step>> = {
  none: {
    es: { title: "Pide tu taxi", text: "Pulsa el botón amarillo, escribe a dónde vas y pulsa «Pedir Taxi»." },
    en: { title: "Book your taxi", text: "Press the yellow button, type where you are going and press «Request taxi»." },
    ru: { title: "Закажи такси", text: "Нажми жёлтую кнопку, напиши, куда едешь, и нажми «Pedir Taxi»." },
    fr: { title: "Commandez votre taxi", text: "Appuyez sur le bouton jaune, indiquez votre destination et appuyez sur «Commander»." },
    de: { title: "Taxi bestellen", text: "Drücke den gelben Knopf, gib dein Ziel ein und drücke «Taxi bestellen»." },
    it: { title: "Prenota il taxi", text: "Premi il pulsante giallo, scrivi dove vai e premi «Chiama taxi»." },
    zh: { title: "叫车", text: "点击黄色按钮，输入目的地，然后点击「叫车」。" },
  },
  requested: {
    es: { title: "Buscando un taxi…", text: "Espera aquí y no cierres esta página. Te avisaremos cuando un conductor acepte." },
    en: { title: "Looking for a taxi…", text: "Wait here and keep this page open. We will tell you when a driver accepts." },
    ru: { title: "Ищем такси…", text: "Подожди и не закрывай эту страницу. Мы сообщим, когда водитель примет заказ." },
    fr: { title: "Recherche d’un taxi…", text: "Patientez et gardez cette page ouverte. Nous vous préviendrons dès qu’un chauffeur accepte." },
    de: { title: "Taxi wird gesucht…", text: "Warte hier und lass die Seite offen. Wir melden uns, sobald ein Fahrer annimmt." },
    it: { title: "Cerchiamo un taxi…", text: "Attendi e non chiudere la pagina. Ti avviseremo quando un autista accetta." },
    zh: { title: "正在寻找出租车…", text: "请在此等待，不要关闭页面。司机接单后会通知你。" },
  },
  accepted: {
    es: { title: "¡Taxi asignado!", text: "Un conductor ha aceptado tu viaje. Ve al punto de recogida." },
    en: { title: "Taxi assigned!", text: "A driver accepted your ride. Go to the pickup point." },
    ru: { title: "Такси назначено!", text: "Водитель принял заказ. Иди к месту посадки." },
    fr: { title: "Taxi attribué !", text: "Un chauffeur a accepté. Rendez-vous au point de départ." },
    de: { title: "Taxi zugewiesen!", text: "Ein Fahrer hat angenommen. Geh zum Abholort." },
    it: { title: "Taxi assegnato!", text: "Un autista ha accettato. Vai al punto di partenza." },
    zh: { title: "已派车！", text: "司机已接单，请前往上车点。" },
  },
  driver_arriving: {
    es: { title: "El taxi viene hacia ti", text: "Mira el mapa abajo. Espera en el punto de recogida." },
    en: { title: "Your taxi is on the way", text: "See the map below. Wait at the pickup point." },
    ru: { title: "Такси едет к тебе", text: "Смотри карту ниже. Жди на месте посадки." },
    fr: { title: "Votre taxi arrive", text: "Regardez la carte ci-dessous. Attendez au point de départ." },
    de: { title: "Dein Taxi kommt", text: "Sieh dir die Karte unten an. Warte am Abholort." },
    it: { title: "Il taxi sta arrivando", text: "Guarda la mappa qui sotto. Aspetta al punto di partenza." },
    zh: { title: "出租车正在赶来", text: "查看下方地图，在上车点等候。" },
  },
  in_progress: {
    es: { title: "¡Buen viaje!", text: "Al llegar, paga al conductor en el coche con tarjeta o efectivo." },
    en: { title: "Enjoy your ride!", text: "On arrival, pay the driver in the car by card or cash." },
    ru: { title: "Хорошей поездки!", text: "На месте заплати водителю в машине картой или наличными." },
    fr: { title: "Bon trajet !", text: "À l’arrivée, payez le chauffeur dans la voiture par carte ou en espèces." },
    de: { title: "Gute Fahrt!", text: "Bezahle am Ziel im Auto mit Karte oder bar." },
    it: { title: "Buon viaggio!", text: "All’arrivo paga l’autista in auto con carta o contanti." },
    zh: { title: "祝旅途愉快！", text: "到达后在车内用银行卡或现金付款给司机。" },
  },
  rate: {
    es: { title: "Valora tu viaje", text: "Pon de 1 a 5 estrellas abajo. Sin valorar no podrás pedir otro taxi." },
    en: { title: "Rate your ride", text: "Give 1 to 5 stars below. You need to rate before booking again." },
    ru: { title: "Оцени поездку", text: "Поставь от 1 до 5 звёзд ниже. Без оценки новый заказ не пройдёт." },
    fr: { title: "Notez votre trajet", text: "Donnez 1 à 5 étoiles ci-dessous. La note est nécessaire pour commander à nouveau." },
    de: { title: "Fahrt bewerten", text: "Gib unten 1 bis 5 Sterne. Ohne Bewertung keine neue Bestellung." },
    it: { title: "Valuta la corsa", text: "Dai da 1 a 5 stelle qui sotto. Senza valutazione non puoi prenotare di nuovo." },
    zh: { title: "评价行程", text: "在下方给 1 到 5 星。评价后才能再次叫车。" },
  },
  done: {
    es: { title: "Todo listo", text: "Gracias por viajar con TAXIYA. Puedes pedir otro taxi cuando quieras." },
    en: { title: "All done", text: "Thanks for riding with TAXIYA. Book another taxi any time." },
    ru: { title: "Всё готово", text: "Спасибо, что ездишь с TAXIYA. Можно заказать новое такси в любой момент." },
    fr: { title: "C’est terminé", text: "Merci d’avoir voyagé avec TAXIYA. Commandez un autre taxi quand vous voulez." },
    de: { title: "Alles erledigt", text: "Danke, dass du mit TAXIYA fährst. Bestelle jederzeit ein neues Taxi." },
    it: { title: "Tutto fatto", text: "Grazie per aver viaggiato con TAXIYA. Prenota un altro taxi quando vuoi." },
    zh: { title: "完成", text: "感谢乘坐 TAXIYA。随时可以再次叫车。" },
  },
};

export const PAID_IN_CAR: Record<TaxiyaLanguage, string> = { es: "Pagado en el coche", en: "Paid in the car", ru: "Оплачено в машине", fr: "Payé dans la voiture", de: "Im Auto bezahlt", it: "Pagato in auto", zh: "已在车内付款" };
export const BOOK_BUTTON: Record<TaxiyaLanguage, string> = { es: "Pedir Taxi", en: "Request taxi", ru: "Заказать такси", fr: "Commander", de: "Taxi bestellen", it: "Chiama taxi", zh: "叫车" };

export function passengerStep(key: Key, lang: TaxiyaLanguage): Step { return S[key][lang] || S[key].es; }
export type PassengerStepKey = Key;

import { type TaxiyaLanguage } from "./languages";
import type { QuickCode } from "./ride-requests";

const ORDER: TaxiyaLanguage[] = ["es", "en", "ru", "fr", "de", "it", "zh"];
type Row = readonly [string, string, string, string, string, string, string];

// Bookings, chat and the fare note. Each row: es, en, ru, fr, de, it, zh.
const TEXT = {
  now: ["Ahora", "Now", "Сейчас", "Maintenant", "Jetzt", "Adesso", "现在"],
  later: ["Reservar", "Book ahead", "Заранее", "Réserver", "Vorbestellen", "Prenota", "预约"],
  day: ["Día", "Day", "День", "Jour", "Tag", "Giorno", "日期"],
  time: ["Hora", "Time", "Время", "Heure", "Uhrzeit", "Ora", "时间"],
  spainTime: ["Hora de España, en el lugar de recogida.", "Spanish time, at the pickup place.", "Время местное, испанское, там, где тебя заберут.", "Heure espagnole, au lieu de départ.", "Spanische Zeit am Abholort.", "Ora spagnola, nel luogo di partenza.", "以西班牙上车地点当地时间为准。"],
  bookFor: ["Reservar para", "Book for", "Заказать на", "Réserver pour", "Vorbestellen für", "Prenota per", "预约"],
  notFound: ["No encontramos esa dirección. Escribe la calle, el número y el pueblo.", "We could not find that address. Type the street, number and town.", "Не нашли такой адрес. Напиши улицу, номер дома и город.", "Adresse introuvable. Indiquez la rue, le numéro et la ville.", "Adresse nicht gefunden. Gib Straße, Hausnummer und Ort ein.", "Indirizzo non trovato. Scrivi via, numero e città.", "找不到该地址。请输入街道、门牌号和城镇。"],
  bookings: ["Mis reservas", "My bookings", "Мои заказы заранее", "Mes réservations", "Meine Vorbestellungen", "Le mie prenotazioni", "我的预约"],
  open: ["Esperando a un taxista", "Waiting for a taxi driver", "Ждём, когда таксист примет заказ", "En attente d’un chauffeur", "Warten auf einen Taxifahrer", "In attesa di un tassista", "等待司机接单"],
  openText: ["Te avisamos aquí cuando un taxista la acepte. Si nadie la acepta antes, 20 minutos antes de la hora buscamos el taxi libre más cercano.", "We will tell you here when a driver accepts. If nobody does, we look for the nearest free taxi 20 minutes before the time.", "Сообщим здесь, когда таксист примет заказ. Если никто не примет, за 20 минут до времени начнём искать ближайшее свободное такси.", "Nous vous prévenons ici dès qu’un chauffeur accepte. Sinon, nous cherchons le taxi libre le plus proche 20 minutes avant l’heure.", "Wir melden uns hier, sobald ein Fahrer annimmt. Sonst suchen wir 20 Minuten vorher das nächste freie Taxi.", "Ti avvisiamo qui quando un tassista accetta. Altrimenti, 20 minuti prima cerchiamo il taxi libero più vicino.", "司机接单后会在此通知您。若无人接单，我们将在出发前 20 分钟寻找最近的空车。"],
  taken: ["Reserva aceptada", "Booking accepted", "Заказ принят", "Réservation acceptée", "Vorbestellung angenommen", "Prenotazione accettata", "预约已接单"],
  takenText: ["Este taxista vendrá a recogerte:", "This driver will pick you up:", "За тобой приедет:", "Ce chauffeur viendra vous chercher :", "Dieser Fahrer holt dich ab:", "Verrà a prenderti:", "接您的司机："],
  expired: ["No encontramos taxi para esta reserva. Pide uno ahora o elige otra hora.", "We found no taxi for this booking. Request one now or choose another time.", "Для этого заказа такси не нашлось. Закажи сейчас или выбери другое время.", "Aucun taxi trouvé pour cette réservation. Commandez maintenant ou choisissez une autre heure.", "Für diese Vorbestellung gab es kein Taxi. Bestelle jetzt oder wähle eine andere Zeit.", "Nessun taxi trovato per questa prenotazione. Chiamane uno ora o scegli un altro orario.", "此预约未找到出租车。请立即叫车或选择其他时间。"],
  released: ["El taxista no podrá venir. Tu reserva sigue activa y buscamos otro.", "The driver cannot come. Your booking is still active and we are looking for another one.", "Таксист не сможет приехать. Заказ остаётся, ищем другого.", "Le chauffeur ne pourra pas venir. Votre réservation reste active, nous en cherchons un autre.", "Der Fahrer kann nicht kommen. Deine Vorbestellung bleibt aktiv, wir suchen einen anderen.", "Il tassista non potrà venire. La prenotazione resta attiva e ne cerchiamo un altro.", "司机无法前来。您的预约仍然有效，正在寻找其他司机。"],
  cancel: ["Cancelar reserva", "Cancel booking", "Отменить заказ", "Annuler la réservation", "Vorbestellung stornieren", "Annulla prenotazione", "取消预约"],
  cancelAsk: ["¿Cancelar esta reserva?", "Cancel this booking?", "Отменить этот заказ?", "Annuler cette réservation ?", "Diese Vorbestellung stornieren?", "Annullare questa prenotazione?", "取消此预约？"],
  rescue: ["Buscar otro taxi ahora", "Find another taxi now", "Искать другое такси сейчас", "Chercher un autre taxi maintenant", "Jetzt ein anderes Taxi suchen", "Cerca subito un altro taxi", "立即寻找其他出租车"],
  rescueAsk: ["¿El taxista no viene? Buscaremos ahora cualquier taxi libre cerca.", "Driver not coming? We will look for any free taxi nearby now.", "Таксист не едет? Сейчас поищем любое свободное такси рядом.", "Le chauffeur ne vient pas ? Nous cherchons tout de suite un taxi libre.", "Der Fahrer kommt nicht? Wir suchen jetzt ein freies Taxi in der Nähe.", "Il tassista non arriva? Cerchiamo subito un taxi libero vicino.", "司机没来？我们将立即寻找附近的空车。"],
  driverOpen: ["Reservas libres", "Open bookings", "Свободные заказы заранее", "Réservations disponibles", "Freie Vorbestellungen", "Prenotazioni libere", "可接预约"],
  driverMine: ["Mis reservas", "My bookings", "Мои принятые заказы", "Mes réservations", "Meine Vorbestellungen", "Le mie prenotazioni", "我的预约"],
  take: ["Aceptar reserva", "Accept booking", "Взять заказ", "Accepter la réservation", "Vorbestellung annehmen", "Accetta prenotazione", "接受预约"],
  takeAsk: ["Si aceptas, el cliente contará contigo. ¿Podrás ir?", "If you accept, the passenger will count on you. Can you go?", "Если берёшь, клиент будет на тебя рассчитывать. Точно сможешь?", "Si vous acceptez, le client comptera sur vous. Pourrez-vous y aller ?", "Wenn du annimmst, verlässt sich der Fahrgast auf dich. Kannst du kommen?", "Se accetti, il cliente conterà su di te. Potrai andare?", "接受后乘客会依靠您。您确定能去吗？"],
  release: ["No puedo ir", "I cannot go", "Не смогу поехать", "Je ne peux pas y aller", "Ich kann nicht", "Non posso andare", "我去不了"],
  releaseAsk: ["¿Seguro? Avisaremos al cliente y buscaremos a otro taxista.", "Are you sure? We will tell the passenger and look for another driver.", "Точно? Сообщим клиенту и поищем другого таксиста.", "Vous êtes sûr ? Nous préviendrons le client et chercherons un autre chauffeur.", "Sicher? Wir informieren den Fahrgast und suchen einen anderen Fahrer.", "Sei sicuro? Avviseremo il cliente e cercheremo un altro tassista.", "确定吗？我们会通知乘客并寻找其他司机。"],
  start: ["Voy a recogerle", "I am on my way", "Еду за клиентом", "Je vais le chercher", "Ich fahre los", "Vado a prenderlo", "我出发去接"],
  startLater: ["Podrás salir desde 2 horas antes. Te avisaremos aquí si tienes esta página abierta.", "You can set off from 2 hours before. We remind you here if this page is open.", "Выехать можно за 2 часа до времени. Напомним здесь, если страница открыта.", "Départ possible 2 heures avant. Rappel ici si cette page est ouverte.", "Losfahren geht ab 2 Stunden vorher. Erinnerung hier, wenn die Seite offen ist.", "Puoi partire da 2 ore prima. Ti avvisiamo qui se la pagina è aperta.", "可提前 2 小时出发。若此页面打开，我们会提醒您。"],
  soon: ["Tienes una reserva pronto", "You have a booking soon", "Скоро заказ, готовься", "Vous avez bientôt une réservation", "Du hast bald eine Vorbestellung", "Hai una prenotazione a breve", "您即将有预约"],
  passengerCancelled: ["El cliente ha cancelado esta reserva.", "The passenger cancelled this booking.", "Клиент отменил этот заказ.", "Le client a annulé cette réservation.", "Der Fahrgast hat storniert.", "Il cliente ha annullato la prenotazione.", "乘客已取消此预约。"],
  passenger: ["Cliente", "Passenger", "Клиент", "Client", "Fahrgast", "Cliente", "乘客"],
  from: ["Recogida", "Pickup", "Откуда", "Départ", "Abholung", "Partenza", "上车点"],
  to: ["Destino", "Destination", "Куда", "Destination", "Ziel", "Destinazione", "目的地"],
  cash: ["Efectivo", "Cash", "Наличные", "Espèces", "Bar", "Contanti", "现金"],
  card: ["Tarjeta", "Card", "Карта", "Carte", "Karte", "Carta", "刷卡"],
  chatDriver: ["Chat con el taxista", "Chat with the driver", "Чат с таксистом", "Discuter avec le chauffeur", "Chat mit dem Fahrer", "Chat con il tassista", "与司机聊天"],
  chatPassenger: ["Chat con el cliente", "Chat with the passenger", "Чат с клиентом", "Discuter avec le client", "Chat mit dem Fahrgast", "Chat con il cliente", "与乘客聊天"],
  chatEmpty: ["Escribe dónde estás o pulsa una frase.", "Type where you are or tap a phrase.", "Напиши, где ты, или нажми готовую фразу.", "Écrivez où vous êtes ou touchez une phrase.", "Schreib, wo du bist, oder tippe auf einen Satz.", "Scrivi dove sei o tocca una frase.", "输入您的位置或点击短语。"],
  chatPh: ["Escribe un mensaje…", "Type a message…", "Напиши сообщение…", "Écrire un message…", "Nachricht schreiben…", "Scrivi un messaggio…", "输入消息…"],
  chatClosed: ["Este chat ya está cerrado.", "This chat is closed.", "Чат уже закрыт.", "Ce chat est fermé.", "Dieser Chat ist geschlossen.", "Questa chat è chiusa.", "聊天已关闭。"],
  send: ["Enviar", "Send", "Отправить", "Envoyer", "Senden", "Invia", "发送"],
  sendPlace: ["Enviar dónde estoy", "Send where I am", "Отправить, где я", "Envoyer ma position", "Meinen Standort senden", "Invia dove sono", "发送我的位置"],
  place: ["Estoy aquí: abrir mapa", "I am here: open map", "Я здесь: открыть карту", "Je suis ici : ouvrir la carte", "Ich bin hier: Karte öffnen", "Sono qui: apri la mappa", "我在这里：打开地图"],
  noGps: ["No pudimos ver tu ubicación. Permite la ubicación en el móvil.", "We could not see your location. Allow location on your phone.", "Не видим, где ты. Разреши геолокацию в телефоне.", "Position introuvable. Autorisez la localisation.", "Standort nicht verfügbar. Erlaube den Standortzugriff.", "Posizione non disponibile. Consenti la posizione sul telefono.", "无法获取位置。请允许手机定位。"],
  newMessage: ["Mensaje nuevo", "New message", "Новое сообщение", "Nouveau message", "Neue Nachricht", "Nuovo messaggio", "新消息"],
  failed: ["No se pudo hacer. Comprueba tu conexión e inténtalo de nuevo.", "It did not work. Check your connection and try again.", "Не получилось. Проверь интернет и попробуй ещё раз.", "Échec. Vérifiez votre connexion et réessayez.", "Hat nicht geklappt. Prüfe die Verbindung und versuch es erneut.", "Non riuscito. Controlla la connessione e riprova.", "操作失败。请检查网络后重试。"],
  fareTitle: ["¿Cuánto marca el taxímetro?", "What does the taximeter show?", "Сколько на счётчике?", "Que marque le compteur ?", "Was zeigt das Taxameter?", "Quanto segna il tassametro?", "计价器显示多少？"],
  fareWhile: ["Al llegar, antes de pagar: haz una foto del taxímetro y escribe el importe.", "On arrival, before paying: take a photo of the taximeter and type the amount.", "Когда приедете, до оплаты: сфотографируй счётчик и впиши сумму.", "À l’arrivée, avant de payer : photographiez le compteur et indiquez le montant.", "Bei Ankunft, vor dem Bezahlen: Taxameter fotografieren und Betrag eingeben.", "All’arrivo, prima di pagare: fotografa il tassametro e scrivi l’importo.", "到达后付款前：请拍下计价器并输入金额。"],
  fareAfter: ["Escribe lo que has pagado y añade la foto del taxímetro. Así comprobamos que el importe es correcto.", "Type what you paid and add the photo of the taximeter, so we can check the amount.", "Впиши, сколько заплатил, и добавь фото счётчика. Так мы проверим, что сумма верная.", "Indiquez ce que vous avez payé et ajoutez la photo du compteur, pour vérifier le montant.", "Gib ein, was du bezahlt hast, und füge das Taxameterfoto hinzu, damit wir den Betrag prüfen können.", "Scrivi quanto hai pagato e aggiungi la foto del tassametro, così verifichiamo l’importo.", "请输入支付金额并添加计价器照片，以便我们核对。"],
  farePhoto: ["Foto del taxímetro", "Photo of the taximeter", "Фото счётчика", "Photo du compteur", "Foto vom Taxameter", "Foto del tassametro", "计价器照片"],
  farePhotoDone: ["Foto lista", "Photo ready", "Фото готово", "Photo prête", "Foto fertig", "Foto pronta", "照片已就绪"],
  fareNoPhoto: ["No tengo foto", "I have no photo", "Фото нет", "Je n’ai pas de photo", "Ich habe kein Foto", "Non ho la foto", "我没有照片"],
  fareAmount: ["Importe en euros", "Amount in euros", "Сумма в евро", "Montant en euros", "Betrag in Euro", "Importo in euro", "金额（欧元）"],
  fareNeedPhoto: ["Falta la foto del taxímetro.", "The photo of the taximeter is missing.", "Не хватает фото счётчика.", "Il manque la photo du compteur.", "Das Taxameterfoto fehlt.", "Manca la foto del tassametro.", "缺少计价器照片。"],
  fareBad: ["Escribe el importe, por ejemplo 12,50.", "Type the amount, for example 12.50.", "Впиши сумму, например 12,50.", "Indiquez le montant, par exemple 12,50.", "Gib den Betrag ein, zum Beispiel 12,50.", "Scrivi l’importo, per esempio 12,50.", "请输入金额，例如 12.50。"],
  fareSaved: ["Gracias, importe guardado.", "Thank you, amount saved.", "Спасибо, сумма записана.", "Merci, montant enregistré.", "Danke, Betrag gespeichert.", "Grazie, importo salvato.", "谢谢，金额已保存。"],
  sending: ["Enviando…", "Sending…", "Отправляем…", "Envoi…", "Wird gesendet…", "Invio…", "发送中…"],
} satisfies Record<string, Row>;
export type RideTextKey = keyof typeof TEXT;
export const rideText = (language: TaxiyaLanguage, key: RideTextKey) => TEXT[key][ORDER.indexOf(language)];

export const QUICK_TEXT: Record<QuickCode, Row> = {
  at_door: ["Estoy en la puerta", "I am at the door", "Я у входа", "Je suis devant la porte", "Ich stehe an der Tür", "Sono alla porta", "我在门口"],
  two_minutes: ["Salgo en 2 minutos", "I am coming out in 2 minutes", "Выйду через 2 минуты", "Je sors dans 2 minutes", "Ich komme in 2 Minuten raus", "Esco tra 2 minuti", "我 2 分钟后出来"],
  luggage: ["Llevo maletas", "I have luggage", "Я с чемоданами", "J’ai des valises", "Ich habe Koffer", "Ho delle valigie", "我有行李"],
  wait_please: ["Espérame, por favor", "Please wait for me", "Подождите меня, пожалуйста", "Attendez-moi, s’il vous plaît", "Bitte warte auf mich", "Aspettami, per favore", "请等我一下"],
  arrived: ["Ya he llegado", "I have arrived", "Я на месте", "Je suis arrivé", "Ich bin da", "Sono arrivato", "我到了"],
  five_minutes: ["Llego en 5 minutos", "I will be there in 5 minutes", "Буду через 5 минут", "J’arrive dans 5 minutes", "Ich bin in 5 Minuten da", "Arrivo tra 5 minuti", "我 5 分钟后到"],
  traffic: ["Hay tráfico, tardo un poco más", "There is traffic, a little longer", "Пробка, чуть задержусь", "Il y a des bouchons, un peu de retard", "Stau, es dauert etwas länger", "C’è traffico, ritardo un po’", "堵车，会晚一点"],
  where_are_you: ["¿Dónde estás?", "Where are you?", "Где вы?", "Où êtes-vous ?", "Wo bist du?", "Dove sei?", "您在哪里？"],
  ok: ["De acuerdo", "OK", "Хорошо", "D’accord", "In Ordnung", "Va bene", "好的"],
};
export const quickText = (language: TaxiyaLanguage, code: string) => QUICK_TEXT[code as QuickCode]?.[ORDER.indexOf(language)] || code;

/** Why a booking could not be made or changed. */
const REASONS: Record<string, Row> = {
  PASSENGER_ONLY: ["Entra con una cuenta de pasajero para reservar.", "Sign in with a passenger account to book.", "Для заказа войди как пассажир.", "Connectez-vous avec un compte passager.", "Melde dich mit einem Fahrgastkonto an.", "Accedi con un account passeggero.", "请使用乘客账户登录。"],
  BAD_TIME: ["Elige el día y la hora.", "Choose the day and time.", "Выбери день и время.", "Choisissez le jour et l’heure.", "Wähle Tag und Uhrzeit.", "Scegli giorno e ora.", "请选择日期和时间。"],
  TOO_SOON: ["Para reservar, elige una hora a partir de 45 minutos desde ahora. Si es antes, pulsa «Ahora».", "Book at least 45 minutes ahead. For sooner, tap «Now».", "Заранее можно заказать не раньше чем через 45 минут. Если нужно быстрее, нажми «Сейчас».", "Réservez au moins 45 minutes à l’avance. Sinon, touchez «Maintenant».", "Mindestens 45 Minuten im Voraus. Wenn es eiliger ist, tippe «Jetzt».", "Prenota almeno 45 minuti prima. Se è prima, tocca «Adesso».", "请至少提前 45 分钟预约。如更急，请点“现在”。"],
  TOO_FAR: ["Puedes reservar hasta 60 días antes.", "You can book up to 60 days ahead.", "Заказать можно не дальше чем на 60 дней вперёд.", "Réservation possible jusqu’à 60 jours à l’avance.", "Vorbestellung bis zu 60 Tage im Voraus.", "Puoi prenotare fino a 60 giorni prima.", "最多可提前 60 天预约。"],
  TOO_MANY: ["Ya tienes 5 reservas. Cancela una para hacer otra.", "You already have 5 bookings. Cancel one to add another.", "У тебя уже 5 заказов. Отмени один, чтобы сделать новый.", "Vous avez déjà 5 réservations. Annulez-en une.", "Du hast schon 5 Vorbestellungen. Storniere eine.", "Hai già 5 prenotazioni. Annullane una.", "您已有 5 个预约。请先取消一个。"],
  ALREADY_TAKEN: ["Otro taxista ya la ha aceptado.", "Another driver already took it.", "Этот заказ уже взял другой таксист.", "Un autre chauffeur l’a déjà acceptée.", "Ein anderer Fahrer war schneller.", "L’ha già accettata un altro tassista.", "已被其他司机接单。"],
  NOT_FOUND: ["Esta reserva ya no está disponible.", "This booking is no longer available.", "Этого заказа уже нет.", "Cette réservation n’est plus disponible.", "Diese Vorbestellung gibt es nicht mehr.", "Questa prenotazione non è più disponibile.", "此预约已不可用。"],
  NOT_ALLOWED: ["Tu taxi y tus documentos tienen que estar aprobados y vigentes.", "Your taxi and documents must be approved and valid.", "Машина и документы должны быть одобрены и действовать.", "Votre taxi et vos documents doivent être validés et en cours de validité.", "Taxi und Dokumente müssen geprüft und gültig sein.", "Taxi e documenti devono essere approvati e validi.", "您的车辆和证件必须已审核且有效。"],
  BALANCE_REQUIRED: ["Tu saldo está agotado. Recárgalo para aceptar reservas.", "Your balance is empty. Top it up to accept bookings.", "Баланс закончился. Пополни его, чтобы брать заказы.", "Votre solde est épuisé. Rechargez-le.", "Dein Guthaben ist leer. Lade es auf.", "Il tuo saldo è esaurito. Ricaricalo.", "余额不足，请充值。"],
  SAME_HOUR: ["Ya tienes otra reserva a esa hora.", "You already have a booking around that time.", "У тебя уже есть заказ на это время.", "Vous avez déjà une réservation à cette heure.", "Du hast schon eine Vorbestellung um diese Zeit.", "Hai già una prenotazione a quell’ora.", "该时段您已有预约。"],
  TOO_EARLY: ["Todavía es pronto para salir.", "It is too early to set off.", "Ещё рано выезжать.", "Il est trop tôt pour partir.", "Es ist noch zu früh.", "È ancora presto per partire.", "现在出发还太早。"],
  BUSY: ["Termina primero el viaje que tienes ahora.", "Finish your current ride first.", "Сначала закончи текущую поездку.", "Terminez d’abord votre trajet en cours.", "Beende zuerst die aktuelle Fahrt.", "Finisci prima la corsa in corso.", "请先完成当前行程。"],
  PASSENGER_BUSY: ["El cliente tiene otro viaje en marcha. Escríbele por el chat.", "The passenger is on another ride. Write in the chat.", "У клиента сейчас другая поездка. Напиши ему в чат.", "Le client a un autre trajet en cours. Écrivez-lui.", "Der Fahrgast hat gerade eine andere Fahrt. Schreib im Chat.", "Il cliente ha un’altra corsa in corso. Scrivigli in chat.", "乘客正在其他行程中。请在聊天中联系。"],
};
export const bookingReason = (language: TaxiyaLanguage, code: unknown) => (REASONS[String(code)] || TEXT.failed)[ORDER.indexOf(language)];

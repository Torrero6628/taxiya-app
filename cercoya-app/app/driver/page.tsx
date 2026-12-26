"use client";

import { friendlyError } from "@/lib/friendly-error";
import TaxiyaShell from "../components/TaxiyaShell";
import InstallAppButton from "../components/InstallAppButton";
import Link from "next/link";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import { useTaxiyaRole } from "@/lib/use-taxiya-role";
import { TAXIYA_LOCALES, type TaxiyaLanguage, pick, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

import { useCallback, useEffect, useRef, useState } from "react";
import DocumentStatusBanner from "./DocumentStatusBanner";
import ReferralClaim from "./ReferralClaim";
import Reservations from "../components/Reservations";
import RideFeatures, { HOW_IT_WORKS } from "../components/RideFeatures";
import RideChat from "../components/RideChat";
import DriverTripMap from "./DriverTripMap";
import { askNotificationPermission, playAlertSound, showSystemNotification, unlockAlertSound } from "@/lib/alerts";
import { driverStep, STEP_BUTTON, STEP_WORD, type DriverStepKey } from "./next-step";

type Vehicle = {
  id: string;
  service_type: "taxi" | "vtc";
  make: string;
  model: string;
  plate_number: string;
  permit_reference: string | null;
  verification_status: "pending" | "approved" | "rejected" | "suspended";
  is_available: boolean;
  is_online: boolean;
  service_province: string | null;
};
type Trip = {
  id: string;
  service_type: "taxi" | "vtc";
  pickup_address: string;
  destination_address: string;
  status: "accepted" | "driver_arriving" | "in_progress";
  requested_at: string;
  pickup_latitude?: number | null;
  pickup_longitude?: number | null;
  destination_latitude?: number | null;
  destination_longitude?: number | null;
  payment_method?: "in_car_card" | "in_car_cash" | "in_car_mixed" | null;
};
type OpenTrip = { offer_id: string; trip_id: string; vehicle_id: string; expires_at: string; service_type: "taxi" | "vtc"; pickup_address: string; destination_address: string; pickup_province: string | null; requested_at: string; };

const DOCUMENTS_NOT_CURRENT: Record<TaxiyaLanguage, string> = {
  es: "No puedes conectarte: falta un documento vigente (seguro, ITV o certificado de la DGT). Súbelo renovado en Documentos.",
  en: "You cannot go online: a current document is missing (insurance, ITV or DGT record). Upload the renewed one in Documents.",
  ru: "Нельзя выйти на линию: нет действующего документа (страховка, ITV или справка DGT). Загрузите новый в разделе «Документы».",
  fr: "Vous ne pouvez pas vous connecter : un document valide manque (assurance, ITV ou relevé DGT). Téléversez-le renouvelé dans Documents.", de: "Du kannst nicht online gehen: Ein gültiges Dokument fehlt (Versicherung, ITV oder DGT-Auszug). Lade das erneuerte Dokument unter Dokumente hoch.", it: "Non puoi andare online: manca un documento valido (assicurazione, ITV o certificato DGT). Carica quello rinnovato in Documenti.", zh: "无法上线：缺少有效证件（保险、ITV 或 DGT 驾驶记录）。请在“证件”中上传更新后的文件。", nl: "Je kunt niet online: er ontbreekt een geldig document (verzekering, ITV of DGT-uittreksel). Upload het nieuwe bij Documenten.", no: "Du kan ikke gå online: et gyldig dokument mangler (forsikring, ITV eller DGT-utskrift). Last opp det nye under Dokumenter.",
};

// Marker for "not signed in": the text is chosen at render time, so it follows the language switch.
const SIGNED_OUT = "\u0000signed-out";
const FARE_LABEL = { es: "Importe del taxímetro (€)", en: "Taximeter amount (€)", ru: "Сумма по таксометру (€)", fr: "Montant du taximètre (€)", de: "Taxameterbetrag (€)", it: "Importo del tassametro (€)", zh: "计价器金额（€）", nl: "Bedrag op de taximeter (€)", no: "Beløp på taksameteret (€)" };
const FARE_ASK = { es: "Escribe el importe del taxímetro (entre 1 y 1000 €).", en: "Enter the taximeter amount (between 1 and 1000 €).", ru: "Впиши сумму по таксометру (от 1 до 1000 €).", fr: "Saisissez le montant du taximètre (entre 1 et 1000 €).", de: "Gib den Taxameterbetrag ein (zwischen 1 und 1000 €).", it: "Inserisci l’importo del tassametro (tra 1 e 1000 €).", zh: "请输入计价器金额（1 至 1000 €）。", nl: "Vul het bedrag van de taximeter in (tussen 1 en 1000 €).", no: "Skriv inn beløpet på taksameteret (mellom 1 og 1000 €)." };
const ARRIVAL_FAR = { es: "Para iniciar el viaje debes estar a menos de 150 m del punto de recogida.", en: "To start the ride you must be within 150 m of the pickup point.", ru: "Чтобы начать поездку, нужно быть не дальше 150 м от места посадки.", fr: "Pour démarrer, vous devez être à moins de 150 m du point de départ.", de: "Zum Starten musst du höchstens 150 m vom Abholort entfernt sein.", it: "Per iniziare la corsa devi essere entro 150 m dal punto di partenza.", zh: "开始行程前，你必须在上车点 150 米范围内。", nl: "Je moet binnen 150 m van de ophaalplek zijn om de rit te starten.", no: "Du må være innen 150 m fra hentestedet for å starte turen." };
const ARRIVAL_WEAK = { es: "La señal GPS es débil. Acércate a una ventana o sal al exterior y vuelve a intentarlo.", en: "GPS signal is weak. Move outside or near a window and try again.", ru: "Слабый сигнал GPS. Подойди к окну или выйди на улицу и попробуй снова.", fr: "Signal GPS faible. Approchez-vous d’une fenêtre ou sortez, puis réessayez.", de: "GPS-Signal schwach. Geh nach draußen oder ans Fenster und versuche es erneut.", it: "Segnale GPS debole. Avvicinati a una finestra o esci e riprova.", zh: "GPS 信号较弱，请到室外或靠近窗户后重试。", nl: "Het gps-signaal is zwak. Ga naar buiten of bij een raam staan en probeer het opnieuw.", no: "GPS-signalet er svakt. Gå ut eller bort til et vindu og prøv igjen." };

const BALANCE_REQUIRED: Record<TaxiyaLanguage, string> = {
  es: "No puedes conectarte: tu saldo de comisiones está a 0. Recárgalo en Pagos y saldo.",
  en: "You cannot go online: your commission balance is 0. Top it up in Payments and balance.",
  ru: "Нельзя выйти на линию: баланс комиссий 0. Пополните его в разделе «Оплата и баланс».",
  fr: "Vous ne pouvez pas vous connecter : votre solde de commissions est à 0. Rechargez-le dans Paiements et solde.", de: "Du kannst nicht online gehen: Dein Provisionsguthaben ist 0. Lade es unter Zahlungen und Guthaben auf.", it: "Non puoi andare online: il tuo saldo commissioni è 0. Ricaricalo in Pagamenti e saldo.", zh: "无法上线：你的佣金余额为 0。请在“付款与余额”中充值。", nl: "Je kunt niet online: je commissiesaldo is 0. Waardeer het op bij Betalingen en saldo.", no: "Du kan ikke gå online: provisjonssaldoen er 0. Fyll på under Betalinger og saldo.",
};
const PAY_LABEL: Record<TaxiyaLanguage, { title: string; text: string; open: string; card: string; cash: string; mixed: string; pays: string; switchTo: string }> = {
  es: { title: "Pagos y saldo", text: "El pasajero te paga en el coche (tarjeta en tu terminal o efectivo). El 5 % de TAXIYA se descuenta de tu saldo.", open: "Ver saldo y recargar", card: "Tarjeta (tu terminal)", cash: "Efectivo", mixed: "Parte efectivo, parte tarjeta", pays: "Paga con", switchTo: "Cobrado con" },
  en: { title: "Payments and balance", text: "Passengers pay you in the car (card on your terminal or cash). TAXIYA's 5% comes off your balance.", open: "View balance and top up", card: "Card (your terminal)", cash: "Cash", mixed: "Part cash, part card", pays: "Pays by", switchTo: "Collected by" },
  ru: { title: "Оплата и баланс", text: "Пассажир платит вам в машине (картой через ваш терминал или наличными). 5 % TAXIYA списываются с вашего баланса.", open: "Баланс и пополнение", card: "Карта (ваш терминал)", cash: "Наличные", mixed: "Часть наличными, часть картой", pays: "Оплата", switchTo: "Фактически оплачено" },
  fr: { title: "Paiements et solde", text: "Le passager vous paie dans la voiture (carte sur votre terminal ou espèces). Les 5 % de TAXIYA sont prélevés sur votre solde.", open: "Voir le solde et recharger", card: "Carte (votre terminal)", cash: "Espèces", mixed: "En partie espèces, en partie carte", pays: "Paie par", switchTo: "Encaissé par" }, de: {"title":"Zahlungen und Guthaben","text":"Fahrgäste bezahlen dich im Auto (Karte an deinem Terminal oder bar). Die 5 % von TAXIYA werden von deinem Guthaben abgezogen.","open":"Guthaben ansehen und aufladen","card":"Karte (dein Terminal)","cash":"Bar","mixed":"Teils bar, teils Karte","pays":"Zahlt mit","switchTo":"Kassiert mit"}, it: {"title":"Pagamenti e saldo","text":"I passeggeri ti pagano in auto (carta sul tuo terminale o contanti). Il 5 % di TAXIYA viene scalato dal tuo saldo.","open":"Vedi saldo e ricarica","card":"Carta (il tuo terminale)","cash":"Contanti","mixed":"In parte contanti, in parte carta","pays":"Paga con","switchTo":"Incassato con"}, zh: {"title":"付款与余额","text":"乘客在车上付款给你（在你的终端刷卡或付现金）。TAXIYA 的 5% 从你的余额中扣除。","open":"查看余额并充值","card":"刷卡（你的终端）","cash":"现金","mixed":"部分现金，部分刷卡","pays":"支付方式","switchTo":"实际收款方式"}, nl: { title: "Betalingen en saldo", text: "Passagiers betalen je in de auto (kaart op je terminal of contant). De 5% van TAXIYA gaat van je saldo af.", open: "Saldo opwaarderen", card: "Kaart (jouw terminal)", cash: "Contant", mixed: "Deels contant, deels kaart", pays: "Betaalt met", switchTo: "Ontvangen met" }, no: { title: "Betalinger og saldo", text: "Passasjerene betaler deg i bilen (kort på terminalen din eller kontant). TAXIYAs 5 % trekkes fra saldoen din.", open: "Se saldo og fyll på", card: "Kort (din terminal)", cash: "Kontant", mixed: "Delvis kontant, delvis kort", pays: "Betaler med", switchTo: "Mottatt med" },
};
const RIDE_CANCELLED: Record<TaxiyaLanguage, string> = { es: "El pasajero ha cancelado el viaje. No vayas a recogerlo.", en: "The passenger cancelled the ride. Do not go to the pickup.", ru: "Пассажир отменил поездку. Ехать к нему не нужно.", fr: "Le passager a annulé la course. N’allez pas le chercher.", de: "Der Fahrgast hat storniert. Fahr nicht zum Abholort.", it: "Il passeggero ha annullato la corsa. Non andare a prenderlo.", zh: "乘客已取消行程，请不要前往接客。", nl: "De passagier heeft de rit geannuleerd. Ga niet naar de ophaalplek.", no: "Passasjeren har avbestilt turen. Ikke kjør til hentestedet." };
const LET_GO: Record<TaxiyaLanguage, { button: string; ask: string; done: string; passenger: string }> = {
  es: { button: "No puedo hacer este viaje", ask: "¿Cancelar este viaje? El pasajero tendrá que pedir otro taxi.", done: "Viaje cancelado. Ya puedes recibir otros pedidos.", passenger: "Pasajero" },
  en: { button: "I can't do this ride", ask: "Cancel this ride? The passenger will have to order another taxi.", done: "Ride cancelled. You can receive other requests now.", passenger: "Passenger" },
  ru: { button: "Не могу выполнить поездку", ask: "Отменить эту поездку? Пассажиру придётся заказать другое такси.", done: "Поездка отменена. Можно принимать другие заказы.", passenger: "Пассажир" },
  fr: { button: "Je ne peux pas faire cette course", ask: "Annuler cette course ? Le passager devra commander un autre taxi.", done: "Course annulée. Vous pouvez recevoir d’autres demandes.", passenger: "Passager" },
  de: { button: "Ich kann diese Fahrt nicht machen", ask: "Diese Fahrt stornieren? Der Fahrgast muss dann ein anderes Taxi bestellen.", done: "Fahrt storniert. Du kannst wieder Anfragen erhalten.", passenger: "Fahrgast" },
  it: { button: "Non posso fare questa corsa", ask: "Annullare questa corsa? Il passeggero dovrà chiamare un altro taxi.", done: "Corsa annullata. Puoi ricevere altre richieste.", passenger: "Passeggero" },
  zh: { button: "我无法完成此行程", ask: "取消此行程？乘客需要重新叫车。", done: "行程已取消，你可以继续接单。", passenger: "乘客" }, nl: { button: "Ik kan deze rit niet doen", ask: "Deze rit annuleren? De passagier moet dan een andere taxi bestellen.", done: "Rit geannuleerd. Je kunt nu andere aanvragen ontvangen.", passenger: "Passagier" }, no: { button: "Jeg kan ikke ta denne turen", ask: "Avlyse turen? Passasjeren må da bestille en annen taxi.", done: "Turen er avlyst. Du kan nå motta andre forespørsler.", passenger: "Passasjer" },
};
const NOT_ONLINE: Record<TaxiyaLanguage, { papers: string; paused: string }> = {
  es: { papers: "No puedes conectarte: tu licencia de taxi o uno de tus documentos no está vigente. Revísalo en Documentos.", paused: "No puedes conectarte: TAXIYA ha pausado tu cuenta de conductor. Escríbenos en «Contactar con administración»." },
  en: { papers: "You cannot go online: your taxi licence or one of your documents is not valid. Check it in Documents.", paused: "You cannot go online: TAXIYA has paused your driver account. Write to us through “Contact administration”." },
  ru: { papers: "Нельзя выйти на линию: лицензия такси или один из документов недействителен. Проверь в разделе «Документы».", paused: "Нельзя выйти на линию: TAXIYA приостановила твой аккаунт водителя. Напиши нам через «Связаться с администрацией»." },
  fr: { papers: "Connexion impossible : votre licence de taxi ou un document n’est plus valide. Vérifiez dans Documents.", paused: "Connexion impossible : TAXIYA a suspendu votre compte chauffeur. Écrivez-nous via « Contacter l’administration »." },
  de: { papers: "Du kannst nicht online gehen: Deine Taxilizenz oder ein Dokument ist nicht gültig. Prüfe es unter Dokumente.", paused: "Du kannst nicht online gehen: TAXIYA hat dein Fahrerkonto pausiert. Schreib uns über „Verwaltung kontaktieren“." },
  it: { papers: "Non puoi andare online: la licenza taxi o un documento non è valido. Controlla in Documenti.", paused: "Non puoi andare online: TAXIYA ha sospeso il tuo account autista. Scrivici da «Contatta l’amministrazione»." },
  zh: { papers: "无法上线：你的出租车执照或某份证件已失效。请在“证件”中检查。", paused: "无法上线：TAXIYA 已暂停你的司机账户。请通过“联系管理员”给我们留言。" }, nl: { papers: "Je kunt niet online: je taxivergunning of een van je documenten is niet geldig. Kijk bij Documenten.", paused: "Je kunt niet online: TAXIYA heeft je chauffeursaccount gepauzeerd. Schrijf ons via ‘Contact met de administratie’." }, no: { papers: "Du kan ikke gå online: taxiløyvet eller et av dokumentene dine er ikke gyldig. Se under Dokumenter.", paused: "Du kan ikke gå online: TAXIYA har satt sjåførkontoen din på pause. Skriv til oss via «Kontakt administrasjonen»." },
};
const PASSENGER_HERE: Record<TaxiyaLanguage, { title: string; text: string; button: string }> = {
  es: { title: "Tu cuenta es de pasajero", text: "Para trabajar como taxista crea una cuenta de conductor con otro correo.", button: "Crear cuenta de conductor" },
  en: { title: "This is a passenger account", text: "To work as a taxi driver, create a driver account with another email.", button: "Create driver account" },
  ru: { title: "Это аккаунт пассажира", text: "Чтобы работать таксистом, создай аккаунт водителя на другую почту.", button: "Создать аккаунт водителя" },
  fr: { title: "Votre compte est un compte passager", text: "Pour travailler comme taxi, créez un compte chauffeur avec un autre e-mail.", button: "Créer un compte chauffeur" },
  de: { title: "Das ist ein Fahrgastkonto", text: "Um als Taxifahrer zu arbeiten, erstelle ein Fahrerkonto mit einer anderen E-Mail.", button: "Fahrerkonto erstellen" },
  it: { title: "Questo è un account passeggero", text: "Per lavorare come tassista crea un account autista con un’altra e-mail.", button: "Crea account autista" },
  zh: { title: "这是乘客账户", text: "要当出租车司机，请用另一个邮箱创建司机账户。", button: "创建司机账户" }, nl: { title: "Dit is een passagiersaccount", text: "Maak een chauffeursaccount aan met een ander e-mailadres om als taxichauffeur te werken.", button: "Chauffeursaccount aanmaken" }, no: { title: "Dette er en passasjerkonto", text: "Opprett en sjåførkonto med en annen e-post for å jobbe som taxisjåfør.", button: "Opprett sjåførkonto" },
};
// A request older than this was forgotten by the passenger: it is not offered to the driver.
const STALE_REQUEST_MS = 30 * 60 * 1000;
const STRIPE_PAYOUTS = process.env.NEXT_PUBLIC_TAXIYA_PAYMENT_MODE === "stripe";

const words = {
  es: { title: "Panel del conductor", subtitle: "Gestiona tu vehículo y tus viajes.", login: "Inicia sesión para acceder al panel del conductor.", loading: "Cargando tus datos…", empty: "No hay vehículos asociados a esta cuenta. Registra tu vehículo primero.", error: "No se pudieron cargar los datos.", refresh: "Actualizar", available: "Disponible para recibir viajes", unavailable: "No disponible", pending: "Pendiente de verificación", approved: "Verificado", rejected: "Verificación rechazada", suspended: "Suspendido", enable: "Activar disponibilidad", disable: "Dejar de recibir viajes", saving: "Guardando…", saved: "Disponibilidad actualizada.", saveError: "No se pudo cambiar la disponibilidad.", permit: "Permiso", back: "Volver al inicio", taxi: "Taxi", vtc: "VTC", register: "Registrar vehículo", trips: "Viajes asignados", openRequests: "Solicitudes disponibles", noOpenRequests: "No hay solicitudes compatibles en este momento.", accept: "Aceptar pedido", decline: "Rechazar", offerExpires: "Responder antes de", accepting: "Aceptando…", acceptedRequest: "Pedido aceptado correctamente.", acceptError: "No se pudo aceptar el pedido.", declineError: "No se pudo rechazar la solicitud.", noTrips: "No tienes viajes activos.", from: "Recogida", to: "Destino", accepted: "Pedido aceptado", driver_arriving: "En camino al pasajero", in_progress: "Viaje en curso", go: "Ir al pasajero", start: "Iniciar viaje", complete: "Completar viaje", tripSaved: "Estado del viaje actualizado.", tripError: "No se pudo actualizar el viaje.", payouts: "Configurar cobros", payoutsText: "Conecta tu cuenta bancaria de forma segura para recibir tus pagos.", payoutReady: "Cuenta de cobros activa.", payoutPending: "Completa la configuración de Stripe para recibir pagos.", payoutsBusy: "Abriendo Stripe…", payoutsError: "No se pudo iniciar la configuración de cobros.", gpsActive: "GPS activo: compartiendo tu ubicación para recibir solicitudes.", gpsWaiting: "El GPS se activa al aceptar un viaje.", gpsDenied: "Permite la ubicación en el teléfono para compartir tu posición.", gpsSyncError: "No se pudo enviar la ubicación. Comprueba tu conexión y los permisos GPS.", rating: "Tu valoración", reviews: "valoraciones" },
  en: { title: "Driver dashboard", subtitle: "Manage your vehicle and trips.", login: "Sign in to access the driver dashboard.", loading: "Loading your information…", empty: "No vehicles are linked to this account. Register a vehicle first.", error: "Could not load your information.", refresh: "Refresh", available: "Available for ride requests", unavailable: "Unavailable", pending: "Verification pending", approved: "Verified", rejected: "Verification rejected", suspended: "Suspended", enable: "Go available", disable: "Stop receiving rides", saving: "Saving…", saved: "Availability updated.", saveError: "Could not change availability.", permit: "Permit", back: "Back to home", taxi: "Taxi", vtc: "VTC", register: "Register vehicle", trips: "Assigned trips", openRequests: "Available requests", noOpenRequests: "There are no matching requests right now.", accept: "Accept ride", decline: "Decline", offerExpires: "Respond before", accepting: "Accepting…", acceptedRequest: "Ride assigned successfully.", acceptError: "Could not accept this request.", declineError: "Could not decline this request.", noTrips: "You have no active trips.", from: "Pickup", to: "Destination", accepted: "Ride accepted", driver_arriving: "On the way to passenger", in_progress: "Ride in progress", go: "Head to passenger", start: "Start ride", complete: "Complete ride", tripSaved: "Trip status updated.", tripError: "Could not update the trip.", payouts: "Set up payouts", payoutsText: "Securely connect your bank account to receive payouts.", payoutReady: "Payout account is active.", payoutPending: "Complete Stripe setup to receive payouts.", payoutsBusy: "Opening Stripe…", payoutsError: "Could not start payout setup.", gpsActive: "GPS active: sharing your location to receive ride requests.", gpsWaiting: "GPS starts when you accept a ride.", gpsDenied: "Allow location access on your phone to share your position.", gpsSyncError: "Could not send your location. Check your connection and GPS permissions.", rating: "Your rating", reviews: "ratings" },
  ru: { title: "Кабинет водителя", subtitle: "Управление автомобилем и заказами.", login: "Войдите в аккаунт, чтобы открыть кабинет водителя.", loading: "Загружаем ваши данные…", empty: "К этому аккаунту пока не привязаны автомобили. Сначала зарегистрируйте автомобиль.", error: "Не удалось загрузить данные.", refresh: "Обновить", available: "Доступен для заказов", unavailable: "Не доступен", pending: "Ожидает проверки", approved: "Проверен", rejected: "Проверка отклонена", suspended: "Приостановлен", enable: "Выйти на линию", disable: "Приостановить приём заказов", saving: "Сохраняем…", saved: "Доступность обновлена.", saveError: "Не удалось изменить доступность.", permit: "Разрешение", back: "На главную", taxi: "Такси", vtc: "VTC", register: "Зарегистрировать автомобиль", trips: "Назначенные поездки", openRequests: "Доступные заказы", noOpenRequests: "Подходящих заказов сейчас нет.", accept: "Принять заказ", decline: "Отказаться", offerExpires: "Ответить до", accepting: "Принимаем…", acceptedRequest: "Заказ успешно принят.", acceptError: "Не удалось принять заказ.", declineError: "Не удалось отклонить заказ.", noTrips: "Активных поездок пока нет.", from: "Откуда", to: "Куда", accepted: "Заказ принят", driver_arriving: "Еду к пассажиру", in_progress: "Поездка началась", go: "Еду к пассажиру", start: "Начать поездку", complete: "Завершить поездку", tripSaved: "Статус поездки обновлён.", tripError: "Не удалось обновить поездку.", payouts: "Настроить выплаты", payoutsText: "Безопасно подключите банковский счёт для получения выплат.", payoutReady: "Приём выплат настроен.", payoutPending: "Завершите настройку Stripe, чтобы получать выплаты.", payoutsBusy: "Открываем Stripe…", payoutsError: "Не удалось начать настройку выплат.", gpsActive: "GPS включён: передаём местоположение, чтобы получать заказы.", gpsWaiting: "GPS включится после принятия заказа.", gpsDenied: "Разреши доступ к геолокации телефона, чтобы передавать местоположение.", gpsSyncError: "Не удалось передать координаты. Проверь интернет и доступ к GPS.", rating: "Ваша оценка", reviews: "оценок" },
  fr: { title: "Espace chauffeur", subtitle: "Gérez votre véhicule et vos trajets.", login: "Connectez-vous pour accéder à votre espace chauffeur.", loading: "Chargement…", empty: "Aucun véhicule n'est associé à ce compte. Enregistrez d'abord un véhicule.", error: "Impossible de charger vos informations.", refresh: "Actualiser", available: "Disponible pour les demandes", unavailable: "Indisponible", pending: "Vérification en attente", approved: "Vérifié", rejected: "Vérification refusée", suspended: "Suspendu", enable: "Activer la disponibilité", disable: "Ne plus recevoir de trajets", saving: "Enregistrement…", saved: "Disponibilité mise à jour.", saveError: "Impossible de modifier la disponibilité.", permit: "Autorisation", back: "Accueil", taxi: "Taxi", vtc: "VTC", register: "Enregistrer un véhicule", trips: "Trajets attribués", openRequests: "Demandes disponibles", noOpenRequests: "Aucune demande compatible pour le moment.", accept: "Accepter le trajet", decline: "Refuser", offerExpires: "Répondre avant", accepting: "Acceptation…", acceptedRequest: "Trajet attribué avec succès.", acceptError: "Impossible d’accepter cette demande.", declineError: "Impossible de refuser cette demande.", noTrips: "Aucun trajet actif.", from: "Départ", to: "Destination", accepted: "Trajet accepté", driver_arriving: "En route vers le passager", in_progress: "Trajet en cours", go: "Aller au passager", start: "Démarrer le trajet", complete: "Terminer le trajet", tripSaved: "Statut du trajet mis à jour.", tripError: "Impossible de mettre à jour le trajet.", payouts: "Configurer les versements", payoutsText: "Connectez votre compte bancaire en toute sécurité pour recevoir vos versements.", payoutReady: "Le compte de versement est actif.", payoutPending: "Terminez la configuration Stripe pour recevoir les versements.", payoutsBusy: "Ouverture de Stripe…", payoutsError: "Impossible de démarrer la configuration des versements.", gpsActive: "GPS actif : votre position est partagée pour recevoir des demandes.", gpsWaiting: "Le GPS démarre après acceptation d’un trajet.", gpsDenied: "Autorisez la localisation sur votre téléphone pour partager votre position.", gpsSyncError: "Position non transmise. Vérifiez la connexion et les autorisations GPS.", rating: "Votre note", reviews: "avis" }, de: {"title":"Fahrer-Dashboard","subtitle":"Verwalte dein Fahrzeug und deine Fahrten.","login":"Melde dich an, um das Fahrer-Dashboard zu öffnen.","loading":"Deine Daten werden geladen…","empty":"Mit diesem Konto ist kein Fahrzeug verknüpft. Registriere zuerst ein Fahrzeug.","error":"Deine Daten konnten nicht geladen werden.","refresh":"Aktualisieren","available":"Verfügbar für Fahrtanfragen","unavailable":"Nicht verfügbar","pending":"Prüfung ausstehend","approved":"Geprüft","rejected":"Prüfung abgelehnt","suspended":"Gesperrt","enable":"Verfügbar werden","disable":"Keine Fahrten mehr empfangen","saving":"Wird gespeichert…","saved":"Verfügbarkeit aktualisiert.","saveError":"Verfügbarkeit konnte nicht geändert werden.","permit":"Lizenz","back":"Zur Startseite","taxi":"Taxi","vtc":"VTC","register":"Fahrzeug registrieren","trips":"Zugewiesene Fahrten","openRequests":"Verfügbare Anfragen","noOpenRequests":"Derzeit gibt es keine passenden Anfragen.","accept":"Fahrt annehmen","decline":"Ablehnen","offerExpires":"Antworte vor","accepting":"Wird angenommen…","acceptedRequest":"Fahrt erfolgreich zugewiesen.","acceptError":"Diese Anfrage konnte nicht angenommen werden.","declineError":"Diese Anfrage konnte nicht abgelehnt werden.","noTrips":"Du hast keine aktiven Fahrten.","from":"Abholung","to":"Ziel","accepted":"Fahrt angenommen","driver_arriving":"Unterwegs zum Fahrgast","in_progress":"Fahrt läuft","go":"Zum Fahrgast fahren","start":"Fahrt starten","complete":"Fahrt beenden","tripSaved":"Fahrtstatus aktualisiert.","tripError":"Fahrt konnte nicht aktualisiert werden.","payouts":"Auszahlungen einrichten","payoutsText":"Verbinde dein Bankkonto sicher, um Auszahlungen zu erhalten.","payoutReady":"Auszahlungskonto ist aktiv.","payoutPending":"Schließe die Stripe-Einrichtung ab, um Auszahlungen zu erhalten.","payoutsBusy":"Stripe wird geöffnet…","payoutsError":"Einrichtung der Auszahlungen konnte nicht gestartet werden.","gpsActive":"GPS aktiv: Dein Standort wird geteilt, um Fahrtanfragen zu erhalten.","gpsWaiting":"GPS startet, wenn du eine Fahrt annimmst.","gpsDenied":"Erlaube den Standortzugriff auf deinem Handy, um deine Position zu teilen.","gpsSyncError":"Dein Standort konnte nicht gesendet werden. Prüfe Verbindung und GPS-Berechtigungen.","rating":"Deine Bewertung","reviews":"Bewertungen"}, it: {"title":"Pannello autista","subtitle":"Gestisci il tuo veicolo e le tue corse.","login":"Accedi per entrare nel pannello autista.","loading":"Caricamento dei tuoi dati…","empty":"Nessun veicolo collegato a questo account. Registra prima un veicolo.","error":"Impossibile caricare i tuoi dati.","refresh":"Aggiorna","available":"Disponibile per richieste di corsa","unavailable":"Non disponibile","pending":"Verifica in corso","approved":"Verificato","rejected":"Verifica respinta","suspended":"Sospeso","enable":"Diventa disponibile","disable":"Smetti di ricevere corse","saving":"Salvataggio…","saved":"Disponibilità aggiornata.","saveError":"Impossibile cambiare la disponibilità.","permit":"Licenza","back":"Torna alla home","taxi":"Taxi","vtc":"VTC","register":"Registra veicolo","trips":"Corse assegnate","openRequests":"Richieste disponibili","noOpenRequests":"Al momento non ci sono richieste adatte.","accept":"Accetta corsa","decline":"Rifiuta","offerExpires":"Rispondi entro","accepting":"Accettazione…","acceptedRequest":"Corsa assegnata con successo.","acceptError":"Impossibile accettare questa richiesta.","declineError":"Impossibile rifiutare questa richiesta.","noTrips":"Non hai corse attive.","from":"Partenza","to":"Destinazione","accepted":"Corsa accettata","driver_arriving":"In viaggio verso il passeggero","in_progress":"Corsa in corso","go":"Vai dal passeggero","start":"Inizia corsa","complete":"Termina corsa","tripSaved":"Stato della corsa aggiornato.","tripError":"Impossibile aggiornare la corsa.","payouts":"Configura i pagamenti","payoutsText":"Collega in sicurezza il tuo conto bancario per ricevere i pagamenti.","payoutReady":"Il conto per i pagamenti è attivo.","payoutPending":"Completa la configurazione Stripe per ricevere i pagamenti.","payoutsBusy":"Apertura di Stripe…","payoutsError":"Impossibile avviare la configurazione dei pagamenti.","gpsActive":"GPS attivo: condividi la tua posizione per ricevere richieste.","gpsWaiting":"Il GPS si attiva quando accetti una corsa.","gpsDenied":"Consenti l'accesso alla posizione sul telefono per condividerla.","gpsSyncError":"Impossibile inviare la posizione. Controlla la connessione e i permessi GPS.","rating":"La tua valutazione","reviews":"valutazioni"}, zh: {"title":"司机面板","subtitle":"管理你的车辆和行程。","login":"请登录进入司机面板。","loading":"正在加载你的信息…","empty":"此账户未关联车辆，请先登记车辆。","error":"无法加载你的信息。","refresh":"刷新","available":"可接单","unavailable":"不可接单","pending":"等待审核","approved":"已认证","rejected":"审核未通过","suspended":"已暂停","enable":"开始接单","disable":"停止接单","saving":"正在保存…","saved":"接单状态已更新。","saveError":"无法更改接单状态。","permit":"许可证","back":"返回首页","taxi":"出租车","vtc":"VTC","register":"登记车辆","trips":"已分配的行程","openRequests":"可接订单","noOpenRequests":"目前没有匹配的订单。","accept":"接单","decline":"拒绝","offerExpires":"请在此时间前回复","accepting":"正在接单…","acceptedRequest":"行程分配成功。","acceptError":"无法接受此订单。","declineError":"无法拒绝此订单。","noTrips":"你没有进行中的行程。","from":"上车点","to":"目的地","accepted":"已接单","driver_arriving":"正在前往乘客处","in_progress":"行程进行中","go":"前往乘客处","start":"开始行程","complete":"结束行程","tripSaved":"行程状态已更新。","tripError":"无法更新行程。","payouts":"设置收款","payoutsText":"安全绑定你的银行账户以接收款项。","payoutReady":"收款账户已启用。","payoutPending":"完成 Stripe 设置后即可收款。","payoutsBusy":"正在打开 Stripe…","payoutsError":"无法开始收款设置。","gpsActive":"GPS 已开启：正在共享你的位置以接收订单。","gpsWaiting":"接单后 GPS 将开始工作。","gpsDenied":"请在手机上允许位置访问以共享你的位置。","gpsSyncError":"无法发送你的位置，请检查网络和 GPS 权限。","rating":"你的评分","reviews":"条评价"}, nl: { title: "Chauffeurspaneel", subtitle: "Beheer je voertuig en ritten.", login: "Log in om het chauffeurspaneel te openen.", loading: "Je gegevens laden…", empty: "Er zijn geen voertuigen aan dit account gekoppeld. Meld eerst een voertuig aan.", error: "Je gegevens konden niet worden geladen.", refresh: "Vernieuwen", available: "Beschikbaar voor ritten", unavailable: "Niet beschikbaar", pending: "Controle loopt", approved: "Gecontroleerd", rejected: "Controle afgewezen", suspended: "Gepauzeerd", enable: "Beschikbaar worden", disable: "Stoppen met ritten ontvangen", saving: "Opslaan…", saved: "Beschikbaarheid bijgewerkt.", saveError: "De beschikbaarheid kon niet worden gewijzigd.", permit: "Vergunning", back: "Terug naar start", taxi: "Taxi", vtc: "VTC", register: "Voertuig aanmelden", trips: "Toegewezen ritten", openRequests: "Beschikbare aanvragen", noOpenRequests: "Er zijn nu geen passende aanvragen.", accept: "Rit accepteren", decline: "Weigeren", offerExpires: "Reageer vóór", accepting: "Accepteren…", acceptedRequest: "De rit is aan jou toegewezen.", acceptError: "De aanvraag kon niet worden geaccepteerd.", declineError: "De aanvraag kon niet worden geweigerd.", noTrips: "Je hebt geen actieve ritten.", from: "Ophalen", to: "Bestemming", accepted: "Rit geaccepteerd", driver_arriving: "Onderweg naar de passagier", in_progress: "Rit bezig", go: "Naar de passagier rijden", start: "Rit starten", complete: "Rit afronden", tripSaved: "Status van de rit bijgewerkt.", tripError: "De rit kon niet worden bijgewerkt.", payouts: "Uitbetalingen instellen", payoutsText: "Koppel veilig je bankrekening om uitbetalingen te ontvangen.", payoutReady: "De uitbetalingsrekening is actief.", payoutPending: "Rond Stripe af om uitbetalingen te ontvangen.", payoutsBusy: "Stripe openen…", payoutsError: "Het instellen van uitbetalingen kon niet worden gestart.", gpsActive: "Gps actief: je locatie wordt gedeeld om ritten te ontvangen.", gpsWaiting: "Gps start zodra je een rit accepteert.", gpsDenied: "Sta locatie toe op je telefoon om je positie te delen.", gpsSyncError: "Je locatie kon niet worden verstuurd. Controleer je verbinding en de gps-rechten.", rating: "Jouw beoordeling", reviews: "beoordelingen" }, no: { title: "Sjåførpanel", subtitle: "Administrer bilen og turene dine.", login: "Logg inn for å åpne sjåførpanelet.", loading: "Laster opplysningene dine…", empty: "Ingen biler er knyttet til kontoen. Registrer en bil først.", error: "Opplysningene dine kunne ikke lastes.", refresh: "Oppdater", available: "Ledig for turer", unavailable: "Ikke ledig", pending: "Venter på kontroll", approved: "Godkjent", rejected: "Kontroll avvist", suspended: "Satt på pause", enable: "Bli ledig", disable: "Slutt å motta turer", saving: "Lagrer…", saved: "Status er oppdatert.", saveError: "Status kunne ikke endres.", permit: "Løyve", back: "Tilbake til forsiden", taxi: "Taxi", vtc: "VTC", register: "Registrer bil", trips: "Tildelte turer", openRequests: "Ledige forespørsler", noOpenRequests: "Ingen passende forespørsler akkurat nå.", accept: "Godta turen", decline: "Avslå", offerExpires: "Svar innen", accepting: "Godtar…", acceptedRequest: "Turen er tildelt deg.", acceptError: "Forespørselen kunne ikke godtas.", declineError: "Forespørselen kunne ikke avslås.", noTrips: "Du har ingen aktive turer.", from: "Henting", to: "Reisemål", accepted: "Turen er godtatt", driver_arriving: "På vei til passasjeren", in_progress: "Turen pågår", go: "Kjør til passasjeren", start: "Start turen", complete: "Avslutt turen", tripSaved: "Turens status er oppdatert.", tripError: "Turen kunne ikke oppdateres.", payouts: "Sett opp utbetalinger", payoutsText: "Koble til bankkontoen trygt for å motta utbetalinger.", payoutReady: "Utbetalingskontoen er aktiv.", payoutPending: "Fullfør Stripe-oppsettet for å motta utbetalinger.", payoutsBusy: "Åpner Stripe…", payoutsError: "Oppsett av utbetaling kunne ikke startes.", gpsActive: "GPS aktiv: posisjonen din deles for å motta turer.", gpsWaiting: "GPS starter når du godtar en tur.", gpsDenied: "Gi tilgang til posisjon på telefonen for å dele posisjonen din.", gpsSyncError: "Posisjonen din kunne ikke sendes. Sjekk nettet og GPS-tillatelsen.", rating: "Vurderingen din", reviews: "vurderinger" },
} as const;
type Language = keyof typeof words;

export default function DriverPage() {
  const [language] = useTaxiyaLanguage();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [ratingSummary, setRatingSummary] = useState({ average: 0, count: 0 });
  const [trips, setTrips] = useState<Trip[]>([]);
  const [openTrips, setOpenTrips] = useState<OpenTrip[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [fareInput, setFareInput] = useState<Record<string, string>>({});
  const [payoutBusy, setPayoutBusy] = useState(false);
  const [payoutReady, setPayoutReady] = useState(false);
  const [payoutStatusChecked, setPayoutStatusChecked] = useState(false);
  const [payoutMessage, setPayoutMessage] = useState("");
  const [gpsMessage, setGpsMessage] = useState("");
  const [myPos, setMyPos] = useState<{ latitude: number; longitude: number; heading: number | null; accuracy: number; at: number } | null>(null);
  const lastGpsSentAt = useRef(0);
  const lastVehicleGpsSentAt = useRef(0);
  const loadDataInFlight = useRef<Promise<void> | null>(null);
  const seenOpenTripIds = useRef<Set<string> | null>(null);
  const offersRef = useRef<HTMLHeadingElement>(null);
  const knownTrip = useRef<string | null>(null);
  const closedByMe = useRef<Set<string>>(new Set());
  const [cancelledNotice, setCancelledNotice] = useState(false);
  const [passengerName, setPassengerName] = useState<{ tripId: string; name: string } | null>(null);
  const t = words[language];
  const role = useTaxiyaRole();
  const readyVehicle = vehicles.find((vehicle) => vehicle.verification_status === "approved" && !vehicle.is_online);
  const passengerOnly = role === "passenger" && vehicles.length === 0;
  const activeTripId = trips[0]?.id;
  const onlineVehicleIds = vehicles.filter((vehicle) => vehicle.verification_status === "approved" && vehicle.is_online).map((vehicle) => vehicle.id).join(",");

  const loadData = useCallback(async (showLoading = true, force = false) => {
    // After a button press the new state must be read for sure, even when a background refresh is running.
    if (loadDataInFlight.current) {
      if (!showLoading && !force) return;
      await loadDataInFlight.current;
    }
    let finished = () => {};
    loadDataInFlight.current = new Promise<void>((resolve) => { finished = resolve; });
    if (showLoading) {
      setLoading(true);
      setMessage("");
    }
    try {
      const session = await getTaxiyaSession();
      if (!session) { setMessage(SIGNED_OUT); setVehicles([]); setTrips([]); setOpenTrips([]); return; }
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !key) throw new Error(t.error);
      const headers = { apikey: key, Authorization: "Bearer " + session.access_token };
      const [vehicleResponse, tripResponse, openTripResponse, ratingResponse] = await Promise.all([
        fetch(url + "/rest/v1/vehicles?select=id,service_type,make,model,plate_number,permit_reference,verification_status,is_available,is_online,service_province&order=created_at.desc", { headers, cache: "no-store" }),
        fetch(url + "/rest/v1/trips?select=id,service_type,pickup_address,destination_address,status,requested_at,pickup_latitude,pickup_longitude,destination_latitude,destination_longitude,payment_method&assigned_driver_id=eq." + encodeURIComponent(session.user_id) + "&status=in.(accepted,driver_arriving,in_progress)&order=requested_at.asc", { headers, cache: "no-store" }),
        fetch(url + "/rest/v1/rpc/get_my_trip_offers", { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: "{}", cache: "no-store" }),
        fetch(url + "/rest/v1/trip_ratings?select=stars&driver_id=eq." + encodeURIComponent(session.user_id), { headers, cache: "no-store" }),
      ]);
      if (!vehicleResponse.ok || !tripResponse.ok || !openTripResponse.ok || !ratingResponse.ok) throw new Error(t.error);
      setVehicles(await vehicleResponse.json() as Vehicle[]);
      const nextTrips = await tripResponse.json() as Trip[];
      // The ride was here a moment ago and is gone: tell the driver if the passenger cancelled it.
      const before = knownTrip.current;
      knownTrip.current = nextTrips[0]?.id || null;
      if (before && !nextTrips.some((trip) => trip.id === before) && !closedByMe.current.has(before)) {
        const check = await fetch(url + "/rest/v1/trips?select=status&id=eq." + encodeURIComponent(before), { headers, cache: "no-store" }).catch(() => null);
        const row = check?.ok ? (await check.json() as Array<{ status: string }>)[0] : null;
        if (row?.status === "cancelled") { setCancelledNotice(true); setMessage(""); }
      }
      if (nextTrips.length > 0) setCancelledNotice(false);
      setTrips(nextTrips);
      const offers = await openTripResponse.json() as OpenTrip[];
      const isStale = (offer: OpenTrip) => Date.now() - new Date(offer.requested_at).getTime() > STALE_REQUEST_MS;
      setOpenTrips(offers.filter((offer) => !isStale(offer)));
      // Free the driver for fresh requests at once instead of holding a forgotten one for two minutes.
      for (const offer of offers.filter(isStale)) void fetch(url + "/rest/v1/rpc/decline_trip_offer", { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ p_offer_id: offer.offer_id }) }).catch(() => undefined);
      const ratings = await ratingResponse.json() as Array<{ stars: number }>;
      setRatingSummary({ average: ratings.length ? ratings.reduce((sum, item) => sum + item.stars, 0) / ratings.length : 0, count: ratings.length });
    } catch {
      // Background polling must not erase a successful action message or
      // replace the page with a transient refresh error.
      if (showLoading) setMessage(t.error);
    } finally {
      loadDataInFlight.current = null;
      finished();
      if (showLoading) setLoading(false);
    }
  }, [t]);

  useEffect(() => { void Promise.resolve().then(() => loadData()); }, [loadData]);

  useEffect(() => {
    let active = true;
    if (!STRIPE_PAYOUTS) return;
    async function checkPayoutStatus() {
      const session = await getTaxiyaSession();
      const accessToken = session?.access_token || "";
      if (!accessToken) { if (active) setPayoutStatusChecked(true); return; }
      try {
        const response = await fetch("/api/stripe/connect/status", { headers: { Authorization: "Bearer " + accessToken }, cache: "no-store" });
        const result = response.ok ? await response.json() as { payouts_enabled?: boolean; transfers_active?: boolean } : null;
        if (active) setPayoutReady(result?.payouts_enabled === true && result?.transfers_active === true);
      } catch { if (active) setPayoutReady(false); }
      finally { if (active) setPayoutStatusChecked(true); }
    }
    void checkPayoutStatus();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => { void loadData(false); }, 4000);
    return () => window.clearInterval(timer);
  }, [loadData]);

  // One continuous GPS watcher for the whole driver session (online or on a trip):
  // keeps the map moving every second, sends fixes to the server (every 4 s on a trip,
  // every 10 s while waiting), repeats the last fix when the phone stands still,
  // restarts itself after a GPS error and keeps the screen awake.
  const tripIdRef = useRef<string | undefined>(undefined);
  const vehicleIdsRef = useRef<string[]>([]);
  const latestFix = useRef<GeolocationPosition | null>(null);
  useEffect(() => {
    tripIdRef.current = activeTripId;
    vehicleIdsRef.current = onlineVehicleIds ? onlineVehicleIds.split(",") : [];
  }, [activeTripId, onlineVehicleIds]);
  const needGps = Boolean(activeTripId || onlineVehicleIds);

  const pushLocation = useCallback(async (position: GeolocationPosition) => {
    const now = Date.now();
    const tripId = tripIdRef.current;
    const vehicleIds = vehicleIdsRef.current;
    const sendTrip = Boolean(tripId) && now - lastGpsSentAt.current >= 4000;
    const sendVehicle = vehicleIds.length > 0 && now - lastVehicleGpsSentAt.current >= 10000;
    if (!sendTrip && !sendVehicle) return;
    const session = await getTaxiyaSession();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!session?.access_token || !url || !key) return;
    const headers = { "Content-Type": "application/json", apikey: key, Authorization: "Bearer " + session.access_token };
    const coords = { p_latitude: position.coords.latitude, p_longitude: position.coords.longitude };
    const results: boolean[] = [];
    if (sendTrip && tripId) {
      lastGpsSentAt.current = now;
      try {
        const response = await fetch(url + "/rest/v1/rpc/update_driver_trip_location", { method: "POST", headers, body: JSON.stringify({ p_trip_id: tripId, ...coords }) });
        results.push(response.ok && (await response.json().catch(() => false)) === true);
      } catch { results.push(false); }
    }
    if (sendVehicle) {
      lastVehicleGpsSentAt.current = now;
      await Promise.all(vehicleIds.map(async (vehicleId) => {
        try {
          const response = await fetch(url + "/rest/v1/rpc/update_my_vehicle_location", { method: "POST", headers, body: JSON.stringify({ p_vehicle_id: vehicleId, ...coords }) });
          results.push(response.ok && (await response.json().catch(() => false)) === true);
        } catch { results.push(false); }
      }));
    }
    setGpsMessage(results.every(Boolean) ? t.gpsActive : t.gpsSyncError);
  }, [t]);

  useEffect(() => {
    if (!needGps) return;
    if (!navigator.geolocation) {
      const timer = window.setTimeout(() => setGpsMessage(t.gpsDenied), 0);
      return () => window.clearTimeout(timer);
    }
    let stopped = false;
    let watchId: number | null = null;
    let restartTimer: number | undefined;
    const start = () => {
      watchId = navigator.geolocation.watchPosition(
        (position) => {
          latestFix.current = position;
          setMyPos({ latitude: position.coords.latitude, longitude: position.coords.longitude, heading: position.coords.heading, accuracy: position.coords.accuracy, at: Date.now() });
          void pushLocation(position);
        },
        (error) => {
          setGpsMessage(error.code === error.PERMISSION_DENIED ? t.gpsDenied : t.gpsSyncError);
          if (watchId !== null) navigator.geolocation.clearWatch(watchId);
          watchId = null;
          if (!stopped) restartTimer = window.setTimeout(start, 5000);
        },
        { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 },
      );
    };
    start();
    const heartbeat = window.setInterval(() => { if (latestFix.current) void pushLocation(latestFix.current); }, 5000);

    let wakeLock: { release(): Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } };
    const keepAwake = () => {
      if (document.visibilityState === "visible" && nav.wakeLock) nav.wakeLock.request("screen").then((lock) => { wakeLock = lock; }).catch(() => undefined);
    };
    keepAwake();
    document.addEventListener("visibilitychange", keepAwake);

    return () => {
      stopped = true;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      window.clearTimeout(restartTimer);
      window.clearInterval(heartbeat);
      document.removeEventListener("visibilitychange", keepAwake);
      void wakeLock?.release().catch(() => undefined);
    };
  }, [needGps, pushLocation, t]);


  useEffect(() => {
    const currentIds = new Set(openTrips.map((trip) => trip.trip_id));
    if (seenOpenTripIds.current === null) {
      seenOpenTripIds.current = currentIds;
      return;
    }
    const newlyOffered = openTrips.filter((trip) => !seenOpenTripIds.current?.has(trip.trip_id));
    seenOpenTripIds.current = currentIds;
    const online = vehicles.some((vehicle) => vehicle.verification_status === "approved" && vehicle.is_online && vehicle.is_available);
    if (!online) return;
    if (newlyOffered.length > 0) {
      playAlertSound();
      setMessage("");
      // The Accept button must be on screen at once, also on a small phone.
      window.setTimeout(() => offersRef.current?.parentElement?.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
    }
    for (const trip of newlyOffered) {
      void showSystemNotification("TAXIYA · " + t.openRequests, trip.pickup_address + " → " + trip.destination_address, "taxiya-trip-" + trip.trip_id, "/driver");
    }
  }, [openTrips, vehicles, t]);

  useEffect(() => unlockAlertSound(), []);
  useEffect(() => {
    if (!cancelledNotice) return;
    playAlertSound();
    void showSystemNotification("TAXIYA", pick(language, RIDE_CANCELLED), "taxiya-cancelled", "/driver");
  }, [cancelledNotice]); // eslint-disable-line react-hooks/exhaustive-deps

  // First name of the passenger, so the driver can call out for the right person.
  useEffect(() => {
    if (!activeTripId) return;
    let live = true;
    void (async () => {
      const session = await getTaxiyaSession();
      if (!session) return;
      const response = await fetch("/api/trips/people?trip_id=" + activeTripId, { headers: { Authorization: "Bearer " + session.access_token }, cache: "no-store" }).catch(() => null);
      const result = response?.ok ? await response.json().catch(() => null) as { passenger?: { name?: string | null } } | null : null;
      if (live && result?.passenger?.name) setPassengerName({ tripId: activeTripId, name: result.passenger.name });
    })();
    return () => { live = false; };
  }, [activeTripId]);

  const refreshRides = useCallback(() => void loadData(false, true), [loadData]);

  async function letGo(trip: Trip) {
    if (!window.confirm(LET_GO[language].ask)) return;
    const session = await getTaxiyaSession();
    if (!session) { setMessage(SIGNED_OUT); return; }
    setSaving(trip.id); setMessage("");
    closedByMe.current.add(trip.id);
    try {
      const response = await fetch("/api/trips/driver-cancel", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ trip_id: trip.id }) });
      if (!response.ok) { closedByMe.current.delete(trip.id); throw new Error(t.tripError); }
      await loadData(false, true); setMessage(LET_GO[language].done);
    } catch (error) { setMessage(friendlyError(error, t.tripError)); }
    finally { setSaving(null); }
  }

  async function toggleAvailability(vehicle: Vehicle) {
    if (!vehicle.is_online) askNotificationPermission();
    const session = await getTaxiyaSession();
    if (!session) { setMessage(SIGNED_OUT); return; }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!session.access_token || !url || !key) { setMessage(t.error); return; }
    setSaving(vehicle.id); setMessage("");
    try {
      const response = await fetch(url + "/rest/v1/rpc/set_vehicle_availability", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: key, Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ p_vehicle_id: vehicle.id, p_is_available: !vehicle.is_online }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok && String((result as { message?: string } | null)?.message || "").includes("DOCUMENTS_NOT_CURRENT")) throw new Error(DOCUMENTS_NOT_CURRENT[language]);
      if (!response.ok && String((result as { message?: string } | null)?.message || "").includes("BALANCE_REQUIRED")) throw new Error(BALANCE_REQUIRED[language]);
      if (response.ok && result === false && !vehicle.is_online && trips.length === 0) throw new Error(NOT_ONLINE[language].papers);
      if (!response.ok || result !== true) throw new Error(t.saveError);
      await loadData(false, true);
      // The database quietly keeps a paused driver offline: never say "done" without checking the real state.
      const check = await fetch(url + "/rest/v1/vehicles?select=is_online&id=eq." + encodeURIComponent(vehicle.id), { headers: { apikey: key, Authorization: "Bearer " + session.access_token }, cache: "no-store" }).catch(() => null);
      const real = check?.ok ? (await check.json() as Array<{ is_online: boolean }>)[0] : null;
      if (real && real.is_online === vehicle.is_online) throw new Error(vehicle.is_online ? t.saveError : NOT_ONLINE[language].paused);
      setMessage(t.saved);
    } catch (error) { setMessage(friendlyError(error, t.saveError)); }
    finally { setSaving(null); }
  }

  async function acceptTrip(trip: OpenTrip) {
    const session = await getTaxiyaSession();
    if (!session) { setMessage(SIGNED_OUT); return; }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!session.access_token || !url || !key) { setMessage(t.error); return; }
    setSaving(trip.trip_id); setMessage("");
    try {
      const response = await fetch(url + "/rest/v1/rpc/accept_trip_request", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: key, Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ p_trip_id: trip.trip_id, p_vehicle_id: trip.vehicle_id }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result !== true) { await loadData(false); throw new Error(t.acceptError); }
      await loadData(false, true); setMessage(t.acceptedRequest);
    } catch (error) { setMessage(friendlyError(error, t.acceptError)); }
    finally { setSaving(null); }
  }

  async function declineTrip(trip: OpenTrip) {
    const session = await getTaxiyaSession();
    if (!session) { setMessage(SIGNED_OUT); return; }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!session.access_token || !url || !key) { setMessage(t.error); return; }
    setSaving(trip.trip_id); setMessage("");
    try {
      const response = await fetch(url + "/rest/v1/rpc/decline_trip_offer", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: key, Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ p_offer_id: trip.offer_id }),
      });
      const result = response.ok ? await response.json().catch(() => false) : false;
      if (!response.ok || result !== true) throw new Error(t.declineError);
      await loadData(false, true);
    } catch (error) { setMessage(friendlyError(error, t.declineError)); }
    finally { setSaving(null); }
  }

  async function switchPayment(trip: Trip, method: "in_car_card" | "in_car_cash" | "in_car_mixed") {
    const session = await getTaxiyaSession();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!session?.access_token || !url || !key) { setMessage(SIGNED_OUT); return; }
    setSaving(trip.id); setMessage("");
    try {
      const response = await fetch(url + "/rest/v1/rpc/set_trip_payment_method", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: key, Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ p_trip_id: trip.id, p_method: method }),
      });
      if (!response.ok || (await response.json().catch(() => false)) !== true) throw new Error(t.tripError);
      await loadData(false, true);
    } catch (error) { setMessage(friendlyError(error, t.tripError)); }
    finally { setSaving(null); }
  }

  async function confirmArrival(tripId: string, url: string, key: string, token: string) {
    const headers = { "Content-Type": "application/json", apikey: key, Authorization: "Bearer " + token };
    // A phone that stands still may not produce a new fix for a long time. The live GPS watcher already
    // knows where the car is, so after 3 seconds its last fix is used instead of leaving the driver waiting.
    const position = await new Promise<GeolocationPosition>((resolve, reject) => {
      if (!navigator.geolocation) { reject(new Error(t.gpsDenied)); return; }
      const fallback = window.setTimeout(() => { if (latestFix.current) resolve(latestFix.current); }, 3000);
      navigator.geolocation.getCurrentPosition(
        (fresh) => { window.clearTimeout(fallback); resolve(fresh); },
        (error) => {
          window.clearTimeout(fallback);
          if (error.code !== error.PERMISSION_DENIED && latestFix.current) { resolve(latestFix.current); return; }
          reject(new Error(error.code === error.PERMISSION_DENIED ? t.gpsDenied : pick(language, ARRIVAL_WEAK)));
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
      );
    });
    await fetch(url + "/rest/v1/rpc/update_driver_trip_location", { method: "POST", headers, body: JSON.stringify({ p_trip_id: tripId, p_latitude: position.coords.latitude, p_longitude: position.coords.longitude }) });
    const response = await fetch(url + "/rest/v1/rpc/mark_driver_arrived", { method: "POST", headers, body: JSON.stringify({ p_trip_id: tripId, p_accuracy_m: Math.max(0, Math.round(position.coords.accuracy || 0)) }) });
    if (response.ok) return;
    const raw = String(((await response.json().catch(() => null)) as { message?: unknown } | null)?.message || "");
    const far = /150 metres/.test(raw), weak = /accuracy/i.test(raw);
    throw new Error(far ? pick(language, ARRIVAL_FAR) : weak ? pick(language, ARRIVAL_WEAK) : t.tripError);
  }

  async function advanceTrip(trip: Trip) {
    const next = trip.status === "accepted" ? "driver_arriving" : trip.status === "driver_arriving" ? "in_progress" : "completed";
    const session = await getTaxiyaSession();
    if (!session) { setMessage(SIGNED_OUT); return; }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!session.access_token || !url || !key) { setMessage(t.error); return; }
    setSaving(trip.id); setMessage("");
    try {
      if (next === "completed" && trip.service_type === "taxi") {
        const euros = Number((fareInput[trip.id] || "").replace(",", ".").trim());
        const cents = Math.round(euros * 100);
        if (!Number.isFinite(euros) || cents < 100 || cents > 100000) throw new Error(pick(language, FARE_ASK));
        const fareResponse = await fetch(url + "/rest/v1/rpc/set_driver_trip_fare", {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: key, Authorization: "Bearer " + session.access_token },
          body: JSON.stringify({ p_trip_id: trip.id, p_fare_cents: cents }),
        });
        if (!fareResponse.ok) throw new Error(t.tripError);
      }
      if (next === "completed") closedByMe.current.add(trip.id);
      const rpcName = next === "completed" ? "complete_driver_trip" : "update_driver_trip_status";
      const rpcBody = next === "completed"
        ? { p_trip_id: trip.id }
        : { p_trip_id: trip.id, p_new_status: next };
      const send = () => fetch(url + "/rest/v1/rpc/" + rpcName, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: key, Authorization: "Bearer " + session.access_token },
        body: JSON.stringify(rpcBody),
      });
      let response = await send();
      if (!response.ok && next === "in_progress") {
        const first = String(((await response.clone().json().catch(() => null)) as { message?: unknown } | null)?.message || "");
        if (/GPS arrival/i.test(first)) { await confirmArrival(trip.id, url, key, session.access_token); response = await send(); }
      }
      const result = response.ok ? await response.json().catch(() => null) : null;
      const expectedResult = next === "completed" ? "completed" : next;
      if (!response.ok || result !== expectedResult) {
        const detail = result && typeof result === "object" && "message" in result ? String((result as {message: unknown}).message) : "";
        throw new Error(detail || t.tripError);
      }
      await loadData(false, true); setMessage(t.tripSaved);
    } catch (error) { setMessage(friendlyError(error, t.tripError)); }
    finally { setSaving(null); }
  }

  async function setupPayouts() {
    const session = await getTaxiyaSession();
    const accessToken = session?.access_token || "";
    if (!accessToken) { setPayoutMessage(t.login); return; }
    setPayoutBusy(true);
    setPayoutMessage("");
    try {
      const response = await fetch("/api/stripe/connect", {
        method: "POST",
        headers: { Authorization: "Bearer " + accessToken },
      });
      const result = await response.json() as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error || t.payoutsError);
      window.location.assign(result.url);
    } catch (error) {
      setPayoutMessage(friendlyError(error, t.payoutsError));
    } finally {
      setPayoutBusy(false);
    }
  }

  const statusLabel = (status: Vehicle["verification_status"]) => status === "pending" ? t.pending : status === "approved" ? t.approved : status === "rejected" ? t.rejected : t.suspended;
  const tripStatus = (status: Trip["status"]) => t[status];

  const goOnlineButton = readyVehicle ? <button type="button" disabled={saving !== null} onClick={() => void toggleAvailability(readyVehicle)} className="ty-btn ty-btn-red mt-5 w-full !min-h-[62px] text-lg">{saving === readyVehicle.id ? t.saving : "▶ " + t.enable}</button> : null;

  return (
    <TaxiyaShell wide>
      <ReferralClaim />
      <div className="mx-auto max-w-3xl">
        {/* A new request (2 minutes to answer) or the current ride goes right under the big hint, never at the bottom of the page. */}
        <section className="flex flex-col p-2 sm:p-3">
          <div className="order-[-3] flex items-start justify-between gap-3">
            <div className="min-w-0"><h1 className="text-[26px] font-black leading-tight tracking-[-0.03em] sm:text-[34px]">{t.title}</h1><p className="mt-1 text-[16px] text-[#5B5F6B]">{t.subtitle}</p><div className="mt-4"><DocumentStatusBanner /></div></div>
            <button type="button" onClick={() => void loadData()} disabled={loading} aria-label={t.refresh} className="flex h-12 shrink-0 items-center gap-2 rounded-2xl bg-[#F1F2F5] px-4 text-[15px] font-extrabold text-[#14151A] disabled:opacity-50"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true" className={loading ? "animate-spin" : ""}><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" /></svg><span className="hidden sm:inline">{t.refresh}</span></button>
          </div>
          {!loading && (() => {
            const signedOut = message === SIGNED_OUT;
            const anyApproved = vehicles.some((v) => v.verification_status === "approved");
            const anyOnline = vehicles.some((v) => v.verification_status === "approved" && v.is_online);
            const active = trips[0];
            const key: DriverStepKey = signedOut ? "login"
              : vehicles.length === 0 ? "vehicle"
              : active ? (active.status === "accepted" ? "go" : active.status === "driver_arriving" ? "start" : active.service_type === "taxi" ? "completeTaxi" : "completeVtc")
              : !anyApproved ? "verify"
              : !anyOnline ? "online"
              : openTrips.length > 0 ? "offer" : "wait";
            const passenger = role === "passenger" && key === "vehicle";
            const step = passenger ? { ...driverStep(key, language), ...PASSENGER_HERE[language], n: "!" } : driverStep(key, language);
            const href = key === "login" ? "/login" : key === "vehicle" ? "/register?role=driver" : key === "verify" ? "/driver/documents" : null;
            return <div role="status" aria-live="polite" className={"ty-rise order-[-2] mt-6 rounded-[28px] p-5 sm:p-6 " + (key === "offer" ? "bg-[#E2001A] text-white shadow-[0_20px_50px_-15px_rgba(226,0,26,0.8)]" : "border-[3px] border-[#E2001A] bg-[#FFCC00] text-[#14151A]")}>
              <div className="flex items-start gap-4">
                <span className={"relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-2xl font-black " + (key === "offer" ? "bg-[#FFCC00] text-[#E2001A]" : "bg-[#E2001A] text-white")}>
                  {key === "wait" && <><span className="ty-radar" /><span className="ty-radar r2" /></>}
                  <span className="relative">{step.n}</span>
                </span>
                <div className="min-w-0">
                  <p className={"text-[13px] font-black uppercase tracking-[0.14em] " + (key === "offer" ? "text-[#FFCC00]" : "text-[#B8000F]")}>{step.n === "!" ? "TAXIYA" : STEP_WORD[language] + " " + step.n + " / 8"}</p>
                  <p className="mt-1 text-[26px] font-black leading-tight tracking-tight">{step.title}</p>
                  <p className={"mt-1.5 text-[17px] leading-snug " + (key === "offer" ? "text-white" : "font-semibold text-[#14151A]")}>{step.text}</p>
                </div>
              </div>
              {href && <Link href={href} className="ty-btn ty-btn-red mt-5 w-full !min-h-[60px] text-lg">{passenger ? PASSENGER_HERE[language].button : STEP_BUTTON[key as "login" | "vehicle" | "verify"][language]} →</Link>}
              {key === "online" && goOnlineButton}
            </div>;
          })()}
          {cancelledNotice && <div role="alert" className="ty-pop order-[-3] mt-5 rounded-2xl bg-[#E2001A] p-4 text-white">
            <p className="text-[18px] font-black leading-snug">✕ {RIDE_CANCELLED[language]}</p>
            <button type="button" onClick={() => setCancelledNotice(false)} className="mt-3 min-h-[44px] rounded-xl bg-white px-5 text-[16px] font-extrabold text-[#14151A]">OK</button>
          </div>}
          {!passengerOnly && trips.length === 0 && openTrips.length === 0 && <div className="mt-6"><InstallAppButton language={language} /></div>}
          {!passengerOnly && trips.length === 0 && openTrips.length === 0 && <details className="mt-7 rounded-2xl bg-[#FFCC00] p-4"><summary className="min-h-[44px] cursor-pointer py-2 text-[17px] font-extrabold">{pick(language, HOW_IT_WORKS)}</summary><RideFeatures language={language} only="driver" /></details>}
          {!STRIPE_PAYOUTS && !passengerOnly && <div className="mt-7 rounded-2xl border border-[#E5E5E5] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div><h2 className="font-extrabold">{PAY_LABEL[language].title}</h2><p className="mt-1 text-sm text-[#625B5B]">{PAY_LABEL[language].text}</p></div>
              <Link href="/driver/payments" className="ty-btn ty-btn-primary text-[17px]">{PAY_LABEL[language].open} →</Link>
            </div>
          </div>}
          {STRIPE_PAYOUTS && <div className="mt-7 rounded-2xl border border-[#E5E5E5] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div><h2 className="font-extrabold">{t.payouts}</h2><p className="mt-1 text-sm text-[#625B5B]">{t.payoutsText}</p></div>
              <button type="button" onClick={() => void setupPayouts()} disabled={payoutBusy} className="ty-btn ty-btn-primary text-[17px]">{payoutBusy ? t.payoutsBusy : t.payouts} →</button>
            </div>
            {payoutStatusChecked && <p className={`mt-3 text-sm font-semibold ${payoutReady ? "text-[#E2001A]" : "text-[#80551b]"}`}>{payoutReady ? t.payoutReady : t.payoutPending}</p>}
            {payoutMessage && <p role="status" className="mt-3 text-sm text-[#80551b]">{payoutMessage}</p>}
          </div>}
          {ratingSummary.count > 0 && <div className="mt-5 rounded-2xl border border-[#E5E5E5] bg-[#FFF9E5] p-5">
            <p className="text-xs font-extrabold uppercase tracking-wide text-[#625B5B]">{t.rating}</p>
            <div className="mt-1 flex items-baseline gap-2"><span className="text-3xl font-black text-[#E2001A]">{ratingSummary.average.toFixed(1)} / 5</span><span className="text-sm text-[#625B5B]">★ · {ratingSummary.count} {t.reviews}</span></div>
          </div>}
          {loading && <p className="mt-8 text-sm text-[#625B5B]">{t.loading}</p>}
          {!loading && !passengerOnly && message && trips.length === 0 && openTrips.length === 0 && <p role="status" className="order-[-2] mt-5 rounded-xl bg-[#fff4e5] p-4 text-[16px] font-semibold leading-6 text-[#80551b]">{message === SIGNED_OUT ? <>{t.login} <Link href="/login" className="font-bold text-[#E2001A] underline">→</Link><span className="mt-3 block"><Link href="/register?role=driver" className="inline-block rounded-xl bg-[#E2001A] px-4 py-3 font-bold text-white no-underline">{pick(language, { es: "Registrarme como conductor", en: "Sign up as a driver", ru: "Зарегистрироваться водителем", fr: "M’inscrire comme chauffeur", de: "Als Fahrer registrieren", it: "Registrati come autista", zh: "注册成为司机", nl: "Aanmelden als chauffeur", no: "Registrer deg som sjåfør" })}</Link></span></> : message}</p>}
          {!loading && vehicles.length === 0 && !message && role !== "passenger" && <div className="mt-7 rounded-2xl bg-[#F1F2F5] p-5"><p className="text-[16px] font-semibold text-[#5B5F6B]">{t.empty}</p><Link href="/register" className="mt-4 inline-block text-sm font-bold text-[#E2001A] hover:underline">{t.register} →</Link></div>}
          {!loading && vehicles.length > 0 && <div className="mt-7 space-y-4">
            {vehicles.map((vehicle) => <article key={vehicle.id} className="ty-rise rounded-3xl border-2 border-[#EEF0F3] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="rounded-full bg-[#FFCC00] px-3 py-1 text-xs font-extrabold uppercase text-[#E2001A]">{vehicle.service_type === "taxi" ? t.taxi : t.vtc}</span>
                <span className="text-xs font-bold text-[#625B5B]">{statusLabel(vehicle.verification_status)}</span>
              </div>
              <h2 className="mt-4 text-lg font-extrabold">{vehicle.make} {vehicle.model}</h2>
              <p className="mt-1 text-sm text-[#625B5B]">{vehicle.plate_number}</p>
              <p className="mt-2 text-xs text-[#625B5B]">{t.permit}: {vehicle.permit_reference || "—"}</p>
              {vehicle.verification_status === "approved" ? <>
                <p className={`mt-4 flex items-center gap-2 text-[16px] font-extrabold ${vehicle.is_online ? "text-[#15803D]" : "text-[#5B5F6B]"}`}>{vehicle.is_online ? <span className="ty-live-dot" /> : <span className="h-[9px] w-[9px] rounded-full bg-[#C2C6CF]" />}{vehicle.is_online ? t.available : t.unavailable}</p>
                <button type="button" disabled={saving === vehicle.id} onClick={() => void toggleAvailability(vehicle)} className={"ty-btn mt-3 w-full !min-h-[60px] text-lg " + (vehicle.is_online ? "ty-btn-dark" : "ty-btn-primary")}>{saving === vehicle.id ? t.saving : vehicle.is_online ? "⏸ " + t.disable : "▶ " + t.enable}</button>
              </> : <div className="mt-4 rounded-xl bg-[#fff4e5] p-4">
                <p className="text-sm font-bold text-[#80551b]">{statusLabel(vehicle.verification_status)}</p>
                {vehicle.verification_status !== "suspended" && <>
                  <p className="mt-2 text-sm leading-6 text-[#5c4a2e]">{pick(language, {
                    es: "Siguiente paso: sube tus 7 documentos: DNI o TIE, permiso de conducir, certificado DGT, licencia de taxi, permiso de circulación, seguro e ITV. TAXIYA los revisará y activará tu vehículo.",
                    en: "Next step: upload your 7 documents: ID, driving licence, DGT record, taxi licence, vehicle registration, insurance and ITV. TAXIYA will check them and activate your vehicle.",
                    ru: "Следующий шаг: загрузи 7 документов: DNI или TIE, водительские права, справка DGT, лицензия такси, регистрация машины, страховка и ITV. TAXIYA проверит их и активирует машину.",
                    fr: "Étape suivante : déposez vos 7 documents : pièce d’identité, permis de conduire, certificat DGT, licence de taxi, carte grise, assurance et ITV. TAXIYA les vérifiera et activera votre véhicule.",
                    de: "Nächster Schritt: Lade deine 7 Dokumente hoch: Ausweis, Führerschein, DGT-Auszug, Taxilizenz, Fahrzeugschein, Versicherung und ITV. TAXIYA prüft sie und schaltet dein Fahrzeug frei.",
                    it: "Prossimo passo: carica i tuoi 7 documenti: documento d’identità, patente, certificato DGT, licenza taxi, libretto, assicurazione e ITV. TAXIYA li verificherà e attiverà il veicolo.",
                    zh: "下一步：上传 7 份证件：身份证件、驾照、DGT 记录、出租车执照、车辆登记证、保险和 ITV。TAXIYA 审核后将启用你的车辆。", nl: "Volgende stap: upload je 7 documenten: identiteitsbewijs, rijbewijs, DGT-uittreksel, taxivergunning, kentekenbewijs, verzekering en ITV. TAXIYA controleert ze en activeert je voertuig.", no: "Neste steg: last opp de 7 dokumentene: legitimasjon, førerkort, DGT-utskrift, taxiløyve, vognkort, forsikring og ITV. TAXIYA kontrollerer dem og aktiverer bilen.",
                  })}</p>
                  <Link href="/driver/documents" className="mt-3 inline-block ty-btn ty-btn-primary text-[17px]">{pick(language, { es: "Subir documentos", en: "Upload documents", ru: "Загрузить документы", fr: "Déposer les documents", de: "Dokumente hochladen", it: "Carica documenti", zh: "上传证件", nl: "Documenten uploaden", no: "Last opp dokumenter" })}</Link>
                </>}
              </div>}
            </article>)}
          </div>}
          {!passengerOnly && vehicles.some((v) => v.verification_status === "approved") && <Reservations viewer="driver" language={language} onStarted={refreshRides} />}
          <div hidden={passengerOnly} className={openTrips.length > 0 ? "order-[-1] mt-6" : "mt-10 border-t border-[#E5E5E5] pt-7"}>
            <h2 ref={offersRef} className={openTrips.length > 0 ? "sr-only" : "text-xl font-black"}>{t.openRequests}</h2>
            {openTrips.length > 0 && message && <p role="alert" className="mb-3 rounded-xl bg-[#fff4e5] p-3 text-[15px] font-semibold text-[#80551b]">{message}</p>}
            {!loading && openTrips.length === 0 && <p className="mt-4 rounded-2xl bg-[#F1F2F5] p-5 text-[16px] font-semibold text-[#5B5F6B]">{t.noOpenRequests}</p>}
            <div className="mt-4 space-y-4">
              {openTrips.map((trip) => {
                const matchingVehicle = vehicles.find((vehicle) => vehicle.id === trip.vehicle_id && vehicle.verification_status === "approved" && vehicle.is_online && vehicle.is_available);
                return <article key={trip.offer_id} className="ty-pop rounded-3xl border-[3px] border-[#FFCC00] bg-[#FFFBEA] p-5 shadow-[0_20px_40px_-20px_rgba(255,204,0,0.9)]">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="rounded-full bg-[#FFCC00] px-3 py-1 text-xs font-extrabold uppercase text-[#E2001A]">{trip.service_type === "taxi" ? t.taxi : t.vtc}</span>
                    <span className="text-xs font-semibold text-[#625B5B]">{new Date(trip.requested_at).toLocaleString(TAXIYA_LOCALES[language])}</span>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div><p className="text-xs font-bold uppercase text-[#625B5B]">{t.from}</p><p className="mt-1 text-sm font-semibold">{trip.pickup_address}</p></div>
                    <div><p className="text-xs font-bold uppercase text-[#625B5B]">{t.to}</p><p className="mt-1 text-sm font-semibold">{trip.destination_address}</p></div>
                  </div>
                  <p className="mt-4 text-xs font-semibold text-[#80551b]">{t.offerExpires} {new Date(trip.expires_at).toLocaleTimeString(TAXIYA_LOCALES[language])}</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    {matchingVehicle ? <button type="button" disabled={saving !== null || trips.length > 0} onClick={() => void acceptTrip(trip)} className="ty-btn ty-btn-primary !min-h-[62px] w-full flex-[1_1_100%] text-[20px]">{saving === trip.trip_id ? t.accepting : "✓ " + t.accept}</button> : <p className="self-center text-xs text-[#625B5B]">{t.unavailable}</p>}
                    <button type="button" disabled={saving !== null} onClick={() => void declineTrip(trip)} className="ty-btn ty-btn-ghost !min-h-[52px] flex-1 text-[16px]">{t.decline}</button>
                  </div>
                </article>;
              })}
            </div>
          </div>
          <div hidden={passengerOnly} className={trips.length > 0 ? "order-[-1] mt-6" : "mt-10 border-t border-[#E5E5E5] pt-7"}>
            <h2 className="text-xl font-black">{t.trips}</h2>
            {trips.length > 0 && message && message !== SIGNED_OUT && <p role="alert" className={"mt-4 rounded-xl p-4 text-sm font-bold text-white " + (message === t.tripSaved || message === t.acceptedRequest ? "bg-[#138A36]" : "bg-[#E2001A]")}>{message === t.tripSaved || message === t.acceptedRequest ? "✓ " : ""}{message}</p>}
            <p className="mt-3 flex items-center gap-2.5 rounded-2xl bg-[#F1F2F5] px-4 py-3 text-[15px] font-semibold text-[#14151A]" role="status">{gpsMessage === t.gpsActive ? <span className="ty-live-dot shrink-0" /> : <span className="h-[9px] w-[9px] shrink-0 rounded-full bg-[#F59E0B]" />}{gpsMessage || t.gpsWaiting}{myPos && <span className="ml-auto shrink-0 text-[13px] text-[#5B5F6B]">±{Math.round(myPos.accuracy)} m</span>}</p>
            {!loading && trips.length === 0 && <p className="mt-4 rounded-2xl bg-[#F1F2F5] p-5 text-[16px] font-semibold text-[#5B5F6B]">{t.noTrips}</p>}
            <div className="mt-4 space-y-4">
              {trips.map((trip) => <article key={trip.id} className="ty-rise rounded-3xl border-[3px] border-[#E2001A] bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="rounded-full bg-[#FFCC00] px-3 py-1 text-xs font-extrabold uppercase text-[#E2001A]">{trip.service_type === "taxi" ? t.taxi : t.vtc}</span>
                  <span className="text-sm font-bold text-[#E2001A]">{tripStatus(trip.status)}</span>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div><p className="text-xs font-bold uppercase text-[#625B5B]">{t.from}</p><p className="mt-1 text-sm font-semibold">{trip.pickup_address}</p></div>
                  <div><p className="text-xs font-bold uppercase text-[#625B5B]">{t.to}</p><p className="mt-1 text-sm font-semibold">{trip.destination_address}</p></div>
                </div>
                {passengerName?.tripId === trip.id && <p className="mt-3 text-[17px] font-black">🙋 {LET_GO[language].passenger}: {passengerName.name}</p>}
                <RideChat tripId={trip.id} viewer="driver" language={language} />
                {!STRIPE_PAYOUTS && trip.status === "in_progress" && <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-[#FFF9E5] p-3 text-sm">
                  <label className="flex flex-wrap items-center gap-2">{PAY_LABEL[language].switchTo}:
                    <select value={trip.payment_method || "in_car_card"} disabled={saving === trip.id} onChange={(e) => void switchPayment(trip, e.target.value as "in_car_card" | "in_car_cash" | "in_car_mixed")} className="rounded-lg border border-[#E8D9D4] bg-white px-2 py-1 font-bold">
                      <option value="in_car_card">{PAY_LABEL[language].card}</option>
                      <option value="in_car_cash">{PAY_LABEL[language].cash}</option>
                      <option value="in_car_mixed">{PAY_LABEL[language].mixed}</option>
                    </select>
                  </label>
                </div>}
                {trip.status === "in_progress" && trip.service_type === "taxi" && <label className="mt-5 block text-sm font-bold text-[#625B5B]">{pick(language, FARE_LABEL)}<input type="text" inputMode="decimal" value={fareInput[trip.id] || ""} onChange={(e) => setFareInput((prev) => ({ ...prev, [trip.id]: e.target.value }))} className="mt-2 block w-40 rounded-xl border-2 border-[#E2001A] px-4 py-3 text-2xl font-black text-[#1A1A1A]" /></label>}
                <button type="button" disabled={saving === trip.id} onClick={() => void advanceTrip(trip)} className={"ty-btn mt-5 w-full !min-h-[66px] text-[20px] " + (trip.status === "in_progress" ? "ty-btn-red" : "ty-btn-primary")}>{saving === trip.id ? t.saving : trip.status === "accepted" ? t.go : trip.status === "driver_arriving" ? t.start : t.complete}</button>
                <DriverTripMap trip={trip} me={myPos} language={language} />
                {trip.status !== "in_progress" && <button type="button" disabled={saving === trip.id} onClick={() => void letGo(trip)} className="mt-3 min-h-[48px] w-full rounded-2xl text-[15px] font-bold text-[#5B5F6B] underline underline-offset-4">{LET_GO[language].button}</button>}
              </article>)}
            </div>
          </div>
        </section>
      </div>
    </TaxiyaShell>
  );
}

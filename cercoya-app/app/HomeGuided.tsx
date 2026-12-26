"use client";

import { friendlyError } from "@/lib/friendly-error";
import { askNotificationPermission } from "@/lib/alerts";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import { useTaxiyaRole } from "@/lib/use-taxiya-role";
import { launchProvinces as spanishProvinces } from "@/lib/spanish-coverage";

import { useEffect, useRef, useState, type FormEvent, useSyncExternalStore } from "react";
import Link from "next/link";
import { kmBetween, placeAt, pointFor } from "@/lib/find-place";
import { bookingReason, rideText } from "@/lib/ride-text";
import { translateBookingError } from "@/lib/booking-errors";
import { useRouter } from "next/navigation";
import SpainMap, { type NearbyVehicleMarker } from "./components/SpainMap";
import InstallAppButton from "./components/InstallAppButton";
import RideFeatures from "./components/RideFeatures";
import DownloadQr from "./components/DownloadQr";
import { CardIcon, CashIcon, TaxiIcon, TaxiyaPin, VtcIcon } from "./components/TaxiyaLogo";
import { TAXIYA_LOCALES, type TaxiyaLanguage, pick, useTaxiyaLanguage } from "@/lib/use-taxiya-language";
import { BottomNav, TopBar } from "./components/TaxiyaChrome";
import { VTC_ENABLED } from "@/lib/brand";

type Service = "taxi" | "vtc";
type Language = TaxiyaLanguage;

const copy = {
  es: {
    navHow: "Cómo funciona", navDrivers: "Conductores", switchDriver: "Aceptar pedido", switchPassenger: "Soy pasajero",
    eyebrow: "Movilidad inteligente en España", heroA: "Tu camino.", heroB: "A tu manera.",
    intro: "Encuentra un taxi o un VTC cuando lo necesites. Conectamos pasajeros y conductores para que moverse por España sea más sencillo.",
    rideTab: "Necesito un viaje", driverTab: "Aceptar pedido", serviceLabel: "Selecciona el servicio",
    taxiSub: "Servicio de taxi", vtcSub: "Vehículo con conductor", pickup: "Punto de recogida", pickupPh: "¿Dónde te recogemos?", pickupProvince: "Provincia de recogida", pickupProvincePh: "Ej. Madrid, Alicante, Valencia",
    destination: "Destino", destinationPh: "¿A dónde vamos?", search: "Buscar vehículo",
    fillFields: "Completa el punto de recogida y el destino.", pickupGpsRequired: "Indica la provincia y confirma el punto de recogida con GPS antes de solicitar el vehículo.",
    ratingRequired: "Valora tu viaje anterior (de 1 a 5 estrellas) para poder pedir uno nuevo.",
    ready: "Solicitud enviada. Estamos buscando un vehículo disponible.", loginRequired: "Inicia sesión para solicitar un viaje.", sending: "Enviando solicitud…", requestError: "No se pudo enviar la solicitud. Inténtalo de nuevo.", login: "Iniciar sesión", myTrips: "Mis viajes",
    driverTitle: "Conduce con TAXIYA", driverText: "Registra tu vehículo, indica cuándo estás disponible y recibe solicitudes de viaje. Taxi y VTC tendrán verificaciones de permisos separadas.",
    driverCta: "Quiero información", driverNote: "Crea tu cuenta de conductor y registra tu vehículo directamente aquí.",
    benefits: ["Taxi y VTC", "Conductores verificados", "50 provincias + Ceuta y Melilla"],
    mapLabel: "TAXIYA · España", mapTitle: "Tu movilidad, conectada", mapSub: "Una plataforma. Dos servicios.", mapChoose: "Elige cómo quieres viajar.",
    steps: ["PIDE", "ELIGE", "VIAJA"], twoServices: "Dos servicios",
    sectionEyebrow: "Sencillo desde el primer momento", sectionTitle: "Así funciona TAXIYA",
    stepsTitle: ["Indica tu destino", "Encuentra tu vehículo", "Disfruta del viaje"],
    stepsText: ["Dinos dónde estás y a dónde quieres ir.", "Conectaremos tu solicitud con las opciones disponibles.", "Viaja con conductores y vehículos verificados."],
    footer: "Movilidad conectada en 50 provincias + Ceuta y Melilla.", footerTag: "Taxi y VTC · Verificación de conductores", rights: "Todos los derechos reservados.",
    noticeDriver: "Ya puedes crear tu cuenta de conductor y registrar tu vehículo aquí.",
  },
  en: {
    navHow: "How it works", navDrivers: "Drivers", switchDriver: "Accept a ride", switchPassenger: "I'm a passenger",
    eyebrow: "Smart mobility in Spain", heroA: "Your journey.", heroB: "Your way.",
    intro: "Find a taxi or VTC whenever you need one. We connect passengers and drivers to make getting around Spain easier.",
    rideTab: "I need a ride", driverTab: "Accept a ride", serviceLabel: "Choose your service",
    taxiSub: "Taxi service", vtcSub: "Private hire vehicle", pickup: "Pickup location", pickupPh: "Where should we pick you up?", pickupProvince: "Pickup province", pickupProvincePh: "e.g. Madrid, Alicante, Valencia",
    destination: "Destination", destinationPh: "Where are you going?", search: "Find a vehicle",
    fillFields: "Please enter your pickup location and destination.", pickupGpsRequired: "Select the province and confirm the pickup point with GPS before requesting a vehicle.",
    ratingRequired: "Please rate your previous trip (1 to 5 stars) before requesting a new one.",
    ready: "Request sent. We are looking for an available vehicle.", loginRequired: "Sign in to request a ride.", sending: "Sending request…", requestError: "Could not send your request. Please try again.", login: "Sign in", myTrips: "My rides",
    driverTitle: "Drive with TAXIYA", driverText: "Register your vehicle, set your availability and receive ride requests. Taxi and VTC permits will be checked separately.",
    driverCta: "I want to know more", driverNote: "Create your driver account and register your vehicle right here.",
    benefits: ["Taxi & VTC", "Verified drivers", "50 provinces + Ceuta and Melilla"],
    mapLabel: "TAXIYA · Spain", mapTitle: "Your mobility, connected", mapSub: "One platform. Two services.", mapChoose: "Choose how you want to travel.",
    steps: ["REQUEST", "CHOOSE", "RIDE"], twoServices: "Two services",
    sectionEyebrow: "Simple from the very start", sectionTitle: "How TAXIYA works",
    stepsTitle: ["Enter your destination", "Find your vehicle", "Enjoy the ride"],
    stepsText: ["Tell us where you are and where you want to go.", "We'll match your request with available options.", "Travel with verified drivers and vehicles."],
    footer: "Connected mobility across 50 provinces + Ceuta and Melilla.", footerTag: "Taxi & VTC · Driver verification", rights: "All rights reserved.",
    noticeDriver: "You can create your driver account and register your vehicle here now.",
  },
  ru: {
    navHow: "Как это работает", navDrivers: "Водителям", switchDriver: "Принять заказ", switchPassenger: "Я пассажир",
    eyebrow: "Умная мобильность в Испании", heroA: "Твой маршрут.", heroB: "Твои правила.",
    intro: "Найди такси или VTC, когда это нужно. Мы соединяем пассажиров и водителей, чтобы поездки по Испании стали проще.",
    rideTab: "Мне нужна поездка", driverTab: "Принять заказ", serviceLabel: "Выберите услугу",
    taxiSub: "Такси", vtcSub: "Автомобиль с водителем", pickup: "Место подачи", pickupPh: "Откуда вас забрать?", pickupProvince: "Провинция подачи", pickupProvincePh: "Например: Madrid, Alicante, Valencia",
    destination: "Куда едем", destinationPh: "Укажите пункт назначения", search: "Найти машину",
    fillFields: "Укажите место подачи и пункт назначения.", pickupGpsRequired: "Выбери провинцию и подтверди точку подачи через GPS перед заказом машины.",
    ratingRequired: "Оцените прошлую поездку (от 1 до 5 звёзд), чтобы заказать новую.",
    ready: "Заявка отправлена. Ищем свободный автомобиль.", loginRequired: "Войди в аккаунт, чтобы заказать поездку.", sending: "Отправляем заявку…", requestError: "Не удалось отправить заявку. Попробуй ещё раз.", login: "Войти", myTrips: "Мои поездки",
    driverTitle: "Работай с TAXIYA", driverText: "Добавь автомобиль, укажи свободное время и получай заказы. Разрешения Taxi и VTC будут проверяться отдельно.",
    driverCta: "Хочу узнать больше", driverNote: "Создай аккаунт водителя и зарегистрируй автомобиль прямо здесь.",
    benefits: ["Taxi и VTC", "Проверка водителей", "50 провинций + Сеута и Мелилья"],
    mapLabel: "TAXIYA · Испания", mapTitle: "Твоя мобильность — на связи", mapSub: "Одна платформа. Две услуги.", mapChoose: "Выбери, как хочешь ехать.",
    steps: ["ЗАКАЖИ", "ВЫБЕРИ", "ЕДЬ"], twoServices: "Две услуги",
    sectionEyebrow: "Просто с самого начала", sectionTitle: "Как работает TAXIYA",
    stepsTitle: ["Укажи маршрут", "Найди автомобиль", "Наслаждайся поездкой"],
    stepsText: ["Укажи, где находишься и куда нужно приехать.", "Мы подберём доступные варианты.", "Поездка с проверенными водителями и автомобилями."],
    footer: "Поездки по всей Испании: 50 провинций, Сеута и Мелилья.", footerTag: "Taxi и VTC · Проверка водителей", rights: "Все права защищены.",
    noticeDriver: "Уже можно создать аккаунт водителя и зарегистрировать автомобиль здесь.",
  },
  fr: {
    navHow: "Comment ça marche", navDrivers: "Chauffeurs", switchDriver: "Accepter une course", switchPassenger: "Je suis passager",
    eyebrow: "Mobilité intelligente en Espagne", heroA: "Votre trajet.", heroB: "À votre façon.",
    intro: "Trouvez un taxi ou un VTC quand vous en avez besoin. Nous mettons en relation passagers et chauffeurs pour faciliter vos déplacements en Espagne.",
    rideTab: "Je veux un trajet", driverTab: "Accepter une course", serviceLabel: "Choisissez votre service",
    taxiSub: "Service de taxi", vtcSub: "Voiture avec chauffeur", pickup: "Lieu de prise en charge", pickupPh: "Où venir vous chercher ?", pickupProvince: "Province de prise en charge", pickupProvincePh: "Ex. Madrid, Alicante, Valencia",
    destination: "Destination", destinationPh: "Où souhaitez-vous aller ?", search: "Trouver un véhicule",
    fillFields: "Veuillez indiquer le lieu de prise en charge et la destination.", pickupGpsRequired: "Sélectionnez la province et confirmez le lieu de prise en charge par GPS avant de demander un véhicule.",
    ratingRequired: "Notez votre trajet précédent (1 à 5 étoiles) pour en demander un nouveau.",
    ready: "Demande envoyée. Nous recherchons un véhicule disponible.", loginRequired: "Connectez-vous pour demander un trajet.", sending: "Envoi de la demande…", requestError: "Impossible d’envoyer la demande. Réessayez.", login: "Se connecter", myTrips: "Mes trajets",
    driverTitle: "Devenez chauffeur TAXIYA", driverText: "Enregistrez votre véhicule, indiquez vos disponibilités et recevez des demandes de trajet. Les autorisations Taxi et VTC seront vérifiées séparément.",
    driverCta: "Je souhaite en savoir plus", driverNote: "Créez votre compte chauffeur et enregistrez votre véhicule directement ici.",
    benefits: ["Taxi et VTC", "Chauffeurs vérifiés", "50 provinces + Ceuta et Melilla"],
    mapLabel: "TAXIYA · Espagne", mapTitle: "Votre mobilité, connectée", mapSub: "Une plateforme. Deux services.", mapChoose: "Choisissez votre façon de voyager.",
    steps: ["DEMANDEZ", "CHOISISSEZ", "VOYAGEZ"], twoServices: "Deux services",
    sectionEyebrow: "Simple dès le premier instant", sectionTitle: "Comment fonctionne TAXIYA",
    stepsTitle: ["Indiquez votre destination", "Trouvez votre véhicule", "Profitez du trajet"],
    stepsText: ["Dites-nous où vous êtes et où vous souhaitez aller.", "Nous associerons votre demande aux véhicules disponibles.", "Voyagez avec des chauffeurs et des véhicules vérifiés."],
    footer: "Mobilité connectée dans 50 provinces + Ceuta et Melilla.", footerTag: "Taxi et VTC · Vérification des chauffeurs", rights: "Tous droits réservés.",
    noticeDriver: "Vous pouvez dès maintenant créer votre compte chauffeur et enregistrer votre véhicule ici.",
  }, de: {"navHow":"So funktioniert es","navDrivers":"Fahrer","switchDriver":"Fahrten annehmen","switchPassenger":"Ich bin Fahrgast","eyebrow":"Intelligente Mobilität in Spanien","heroA":"Deine Fahrt.","heroB":"Dein Weg.","intro":"Finde ein Taxi oder einen VTC, wann immer du eines brauchst. Wir verbinden Fahrgäste und Fahrer, damit du dich in Spanien leichter bewegst.","rideTab":"Ich brauche eine Fahrt","driverTab":"Fahrten annehmen","serviceLabel":"Wähle deinen Service","taxiSub":"Taxiservice","vtcSub":"Mietwagen mit Fahrer","pickup":"Abholort","pickupPh":"Wo sollen wir dich abholen?","pickupProvince":"Provinz der Abholung","pickupProvincePh":"z. B. Madrid, Alicante, Valencia","destination":"Ziel","destinationPh":"Wohin möchtest du?","search":"Fahrzeug suchen","fillFields":"Bitte gib Abholort und Ziel ein.","pickupGpsRequired":"Wähle die Provinz und bestätige den Abholpunkt per GPS, bevor du ein Fahrzeug anforderst.","ratingRequired":"Bitte bewerte deine letzte Fahrt (1 bis 5 Sterne), bevor du eine neue anforderst.","ready":"Anfrage gesendet. Wir suchen ein verfügbares Fahrzeug.","loginRequired":"Melde dich an, um eine Fahrt anzufordern.","sending":"Anfrage wird gesendet…","requestError":"Deine Anfrage konnte nicht gesendet werden. Bitte versuche es erneut.","login":"Anmelden","myTrips":"Meine Fahrten","driverTitle":"Fahre mit TAXIYA","driverText":"Registriere dein Fahrzeug, lege deine Verfügbarkeit fest und erhalte Fahrtanfragen. Taxi- und VTC-Lizenzen werden gesondert geprüft.","driverCta":"Mehr erfahren","driverNote":"Erstelle hier dein Fahrerkonto und registriere dein Fahrzeug.","benefits":["Taxi & VTC","Geprüfte Fahrer","50 Provinzen + Ceuta und Melilla"],"mapLabel":"TAXIYA · Spanien","mapTitle":"Deine Mobilität, vernetzt","mapSub":"Eine Plattform. Zwei Services.","mapChoose":"Wähle, wie du reisen möchtest.","steps":["ANFRAGEN","WÄHLEN","FAHREN"],"twoServices":"Zwei Services","sectionEyebrow":"Einfach von Anfang an","sectionTitle":"So funktioniert TAXIYA","stepsTitle":["Ziel eingeben","Fahrzeug finden","Fahrt genießen"],"stepsText":["Sag uns, wo du bist und wohin du möchtest.","Wir verbinden deine Anfrage mit verfügbaren Angeboten.","Fahre mit geprüften Fahrern und Fahrzeugen."],"footer":"Vernetzte Mobilität in 50 Provinzen + Ceuta und Melilla.","footerTag":"Taxi & VTC · Fahrerprüfung","rights":"Alle Rechte vorbehalten.","noticeDriver":"Du kannst hier jetzt dein Fahrerkonto erstellen und dein Fahrzeug registrieren."}, it: {"navHow":"Come funziona","navDrivers":"Autisti","switchDriver":"Accetta corse","switchPassenger":"Sono un passeggero","eyebrow":"Mobilità intelligente in Spagna","heroA":"Il tuo viaggio.","heroB":"A modo tuo.","intro":"Trova un taxi o un NCC quando ti serve. Colleghiamo passeggeri e autisti per muoversi in Spagna più facilmente.","rideTab":"Mi serve una corsa","driverTab":"Accetta corse","serviceLabel":"Scegli il servizio","taxiSub":"Servizio taxi","vtcSub":"Noleggio con conducente","pickup":"Punto di partenza","pickupPh":"Dove ti veniamo a prendere?","pickupProvince":"Provincia di partenza","pickupProvincePh":"es. Madrid, Alicante, Valencia","destination":"Destinazione","destinationPh":"Dove vuoi andare?","search":"Cerca un veicolo","fillFields":"Inserisci il punto di partenza e la destinazione.","pickupGpsRequired":"Seleziona la provincia e conferma il punto di partenza con il GPS prima di richiedere un veicolo.","ratingRequired":"Valuta la corsa precedente (da 1 a 5 stelle) prima di richiederne una nuova.","ready":"Richiesta inviata. Stiamo cercando un veicolo disponibile.","loginRequired":"Accedi per richiedere una corsa.","sending":"Invio della richiesta…","requestError":"Impossibile inviare la richiesta. Riprova.","login":"Accedi","myTrips":"Le mie corse","driverTitle":"Guida con TAXIYA","driverText":"Registra il tuo veicolo, imposta la disponibilità e ricevi richieste di corsa. Le licenze taxi e VTC vengono verificate separatamente.","driverCta":"Voglio saperne di più","driverNote":"Crea qui il tuo account autista e registra il veicolo.","benefits":["Taxi & VTC","Autisti verificati","50 province + Ceuta e Melilla"],"mapLabel":"TAXIYA · Spagna","mapTitle":"La tua mobilità, connessa","mapSub":"Una piattaforma. Due servizi.","mapChoose":"Scegli come vuoi viaggiare.","steps":["RICHIEDI","SCEGLI","VIAGGIA"],"twoServices":"Due servizi","sectionEyebrow":"Semplice fin dall'inizio","sectionTitle":"Come funziona TAXIYA","stepsTitle":["Inserisci la destinazione","Trova il veicolo","Goditi il viaggio"],"stepsText":["Dicci dove sei e dove vuoi andare.","Abbiniamo la tua richiesta alle opzioni disponibili.","Viaggia con autisti e veicoli verificati."],"footer":"Mobilità connessa in 50 province + Ceuta e Melilla.","footerTag":"Taxi & VTC · Verifica autisti","rights":"Tutti i diritti riservati.","noticeDriver":"Ora puoi creare qui il tuo account autista e registrare il veicolo."}, zh: {"navHow":"使用方法","navDrivers":"司机","switchDriver":"接单","switchPassenger":"我是乘客","eyebrow":"西班牙智能出行","heroA":"你的旅程，","heroB":"随你而行。","intro":"随时叫出租车或网约车（VTC）。我们连接乘客与司机，让你在西班牙出行更方便。","rideTab":"我要叫车","driverTab":"接单","serviceLabel":"选择服务","taxiSub":"出租车服务","vtcSub":"带司机租车（VTC）","pickup":"上车地点","pickupPh":"我们去哪里接你？","pickupProvince":"上车省份","pickupProvincePh":"例如 Madrid、Alicante、Valencia","destination":"目的地","destinationPh":"你要去哪里？","search":"寻找车辆","fillFields":"请输入上车地点和目的地。","pickupGpsRequired":"叫车前请选择省份并用 GPS 确认上车点。","ratingRequired":"叫新车前请先为上一次行程评分（1 至 5 星）。","ready":"请求已发送，正在寻找可用车辆。","loginRequired":"请登录后叫车。","sending":"正在发送请求…","requestError":"请求发送失败，请重试。","login":"登录","myTrips":"我的行程","driverTitle":"加入 TAXIYA 当司机","driverText":"登记车辆、设置接单状态即可接收订单。出租车和 VTC 许可证将单独审核。","driverCta":"了解更多","driverNote":"在这里创建司机账户并登记车辆。","benefits":["出租车 & VTC","认证司机","50 个省 + 休达和梅利利亚"],"mapLabel":"TAXIYA · 西班牙","mapTitle":"出行，一网相连","mapSub":"一个平台，两种服务。","mapChoose":"选择你的出行方式。","steps":["叫车","选择","出发"],"twoServices":"两种服务","sectionEyebrow":"从一开始就很简单","sectionTitle":"TAXIYA 如何运作","stepsTitle":["输入目的地","找到车辆","享受旅程"],"stepsText":["告诉我们你在哪里、要去哪里。","我们为你的请求匹配可用车辆。","乘坐经过认证的司机和车辆出行。"],"footer":"覆盖 50 个省 + 休达和梅利利亚的互联出行。","footerTag":"出租车 & VTC · 司机认证","rights":"版权所有。","noticeDriver":"你现在可以在这里创建司机账户并登记车辆。"}, nl: {
    navHow: "Zo werkt het", navDrivers: "Chauffeurs", switchDriver: "Rit accepteren", switchPassenger: "Ik ben passagier",
    eyebrow: "Slim vervoer in Spanje", heroA: "Jouw reis.", heroB: "Jouw manier.",
    intro: "Vind een taxi of VTC wanneer je er een nodig hebt. We brengen passagiers en chauffeurs samen, zodat je makkelijker door Spanje reist.",
    rideTab: "Ik heb vervoer nodig", driverTab: "Rit accepteren", serviceLabel: "Kies je dienst",
    taxiSub: "Taxi", vtcSub: "Auto met privéchauffeur", pickup: "Ophaalplek", pickupPh: "Waar halen we je op?", pickupProvince: "Provincie van ophalen", pickupProvincePh: "bijv. Madrid, Alicante, Valencia",
    destination: "Bestemming", destinationPh: "Waar ga je naartoe?", search: "Voertuig zoeken",
    fillFields: "Vul de ophaalplek en de bestemming in.", pickupGpsRequired: "Kies de provincie en bevestig de ophaalplek met gps voordat je een voertuig aanvraagt.",
    ratingRequired: "Beoordeel eerst je vorige rit (1 tot 5 sterren) voordat je een nieuwe aanvraagt.",
    ready: "Aanvraag verstuurd. We zoeken een beschikbaar voertuig.", loginRequired: "Log in om een rit aan te vragen.", sending: "Aanvraag versturen…", requestError: "De aanvraag is niet verstuurd. Probeer het opnieuw.", login: "Inloggen", myTrips: "Mijn ritten",
    driverTitle: "Rijden met TAXIYA", driverText: "Meld je voertuig aan, stel je beschikbaarheid in en ontvang ritaanvragen. Taxi- en VTC-vergunningen worden apart gecontroleerd.",
    driverCta: "Ik wil meer weten", driverNote: "Maak hier je chauffeursaccount aan en meld je voertuig aan.",
    benefits: ["Taxi en VTC", "Gecontroleerde chauffeurs", "50 provincies + Ceuta en Melilla"],
    mapLabel: "TAXIYA · Spanje", mapTitle: "Jouw vervoer, verbonden", mapSub: "Eén platform. Twee diensten.", mapChoose: "Kies hoe je wilt reizen.",
    steps: ["AANVRAGEN", "KIEZEN", "RIJDEN"], twoServices: "Twee diensten",
    sectionEyebrow: "Eenvoudig vanaf het begin", sectionTitle: "Zo werkt TAXIYA",
    stepsTitle: ["Vul je bestemming in", "Vind je voertuig", "Geniet van de rit"],
    stepsText: ["Vertel ons waar je bent en waar je heen wilt.", "We koppelen je aanvraag aan de beschikbare opties.", "Reis met gecontroleerde chauffeurs en voertuigen."],
    footer: "Vervoer in 50 provincies + Ceuta en Melilla.", footerTag: "Taxi en VTC · Controle van chauffeurs", rights: "Alle rechten voorbehouden.",
    noticeDriver: "Je kunt nu hier je chauffeursaccount aanmaken en je voertuig aanmelden.",
  }, no: {
    navHow: "Slik fungerer det", navDrivers: "Sjåfører", switchDriver: "Godta tur", switchPassenger: "Jeg er passasjer",
    eyebrow: "Smart mobilitet i Spania", heroA: "Din reise.", heroB: "På din måte.",
    intro: "Finn en taxi eller VTC når du trenger det. Vi kobler passasjerer og sjåfører så det blir enklere å reise i Spania.",
    rideTab: "Jeg trenger skyss", driverTab: "Godta tur", serviceLabel: "Velg tjeneste",
    taxiSub: "Taxi", vtcSub: "Bil med privatsjåfør", pickup: "Hentested", pickupPh: "Hvor skal vi hente deg?", pickupProvince: "Provins for henting", pickupProvincePh: "f.eks. Madrid, Alicante, Valencia",
    destination: "Reisemål", destinationPh: "Hvor skal du?", search: "Finn en bil",
    fillFields: "Fyll inn hentested og reisemål.", pickupGpsRequired: "Velg provins og bekreft hentestedet med GPS før du bestiller bil.",
    ratingRequired: "Vurder forrige tur (1 til 5 stjerner) før du bestiller en ny.",
    ready: "Forespørselen er sendt. Vi leter etter en ledig bil.", loginRequired: "Logg inn for å bestille en tur.", sending: "Sender forespørsel…", requestError: "Forespørselen ble ikke sendt. Prøv igjen.", login: "Logg inn", myTrips: "Mine turer",
    driverTitle: "Kjør med TAXIYA", driverText: "Registrer bilen, velg når du er ledig og motta turer. Taxi- og VTC-løyver kontrolleres hver for seg.",
    driverCta: "Jeg vil vite mer", driverNote: "Opprett sjåførkonto og registrer bilen din her.",
    benefits: ["Taxi og VTC", "Kontrollerte sjåfører", "50 provinser + Ceuta og Melilla"],
    mapLabel: "TAXIYA · Spania", mapTitle: "Din mobilitet, samlet", mapSub: "Én plattform. To tjenester.", mapChoose: "Velg hvordan du vil reise.",
    steps: ["BESTILL", "VELG", "KJØR"], twoServices: "To tjenester",
    sectionEyebrow: "Enkelt helt fra start", sectionTitle: "Slik fungerer TAXIYA",
    stepsTitle: ["Skriv inn reisemålet", "Finn bilen din", "Nyt turen"],
    stepsText: ["Fortell oss hvor du er og hvor du skal.", "Vi kobler forespørselen din med ledige biler.", "Reis med kontrollerte sjåfører og biler."],
    footer: "Mobilitet i 50 provinser + Ceuta og Melilla.", footerTag: "Taxi og VTC · Kontroll av sjåfører", rights: "Alle rettigheter forbeholdt.",
    noticeDriver: "Du kan nå opprette sjåførkonto og registrere bilen din her.",
  },
} as const;

const noSubscription = () => () => undefined;

const DRAFT_KEY = "taxiya_ride_draft";
const REQUEST_KEY = "taxiya_taxi_request";

export default function HomeGuided() {
  const router = useRouter();
  const [service, setService] = useState<Service>("taxi");
  const [payMethod, setPayMethod] = useState<"in_car_card" | "in_car_cash">("in_car_card");
  const [language] = useTaxiyaLanguage();
  const role = useTaxiyaRole();
  const onClient = useSyncExternalStore(noSubscription, () => true, () => false);
  // A driver works from the driver panel; the booking page is for passengers.
  useEffect(() => { if (role === "driver") router.replace("/driver"); }, [role, router]);
  const [pickup, setPickup] = useState("");
  const [pickupProvince, setPickupProvince] = useState("");
  const [destination, setDestination] = useState("");
  const [pickupCoordinates, setPickupCoordinates] = useState<{ latitude: number; longitude: number; typed?: boolean } | null>(null);
  const [later, setLater] = useState(false);
  const [bookDay, setBookDay] = useState("");
  const [bookTime, setBookTime] = useState("10:00");
  const bookingId = useRef<{ id: string; key: string } | null>(null);
  const [nearbyVehicles, setNearbyVehicles] = useState<NearbyVehicleMarker[]>([]);
  const [locationBusy, setLocationBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [quote, setQuote] = useState<{ token: string; amount: string; text: string } | null>(null);
  const t = copy[language];
  const L = (v: Record<Language, string>) => pick(language, v);
  // A guest who typed the route and then signed in finds it filled in.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null") as { pickup?: string; destination?: string; pickupProvince?: string } | null;
        if (!draft) return;
        sessionStorage.removeItem(DRAFT_KEY);
        setPickup(draft.pickup || ""); setDestination(draft.destination || ""); setPickupProvince(draft.pickupProvince || "");
      } catch { /* a broken draft is ignored */ }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (notice) noticeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [notice]);

  useEffect(() => {
    if (!pickupCoordinates || !pickupProvince) return;
    const controller = new AbortController();
    let loadingNearby = false;
    const loadNearby = async () => {
      if (loadingNearby || controller.signal.aborted) return;
      loadingNearby = true;
      try {
        const session = await getTaxiyaSession();
        if (!session) {
          if (!controller.signal.aborted) setNearbyVehicles([]);
          return;
        }
        const params = new URLSearchParams({
          lat: String(pickupCoordinates.latitude),
          lng: String(pickupCoordinates.longitude),
          province: pickupProvince,
          service,
        });
        const response = await fetch("/api/vehicles/nearby?" + params.toString(), {
          headers: { Authorization: "Bearer " + session.access_token },
          cache: "no-store",
          signal: controller.signal,
        });
        const result = await response.json() as { vehicles?: NearbyVehicleMarker[] };
        if (!controller.signal.aborted) setNearbyVehicles(response.ok ? result.vehicles || [] : []);
      } catch {
        if (!controller.signal.aborted) setNearbyVehicles([]);
      } finally {
        loadingNearby = false;
      }
    };
    const first = window.setTimeout(() => { void loadNearby(); }, 250);
    const interval = window.setInterval(() => { void loadNearby(); }, 20_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
      controller.abort();
    };
  }, [pickupCoordinates, pickupProvince, service]);

  function capturePickupLocation() {
    if (!navigator.geolocation) {
      setNotice(pick(language, { es: "Este navegador no admite la geolocalización.", en: "Geolocation is not supported by this browser.", ru: "Геолокация не поддерживается этим браузером.", fr: "La géolocalisation n’est pas prise en charge.", de: "Dieser Browser unterstützt keine Standortbestimmung.", it: "Questo browser non supporta la geolocalizzazione.", zh: "此浏览器不支持定位。", nl: "Deze browser ondersteunt geen locatiebepaling.", no: "Denne nettleseren støtter ikke posisjon." }));
      return;
    }
    setLocationBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const point = { latitude: position.coords.latitude, longitude: position.coords.longitude };
        setPickupCoordinates(point);
        setNearbyVehicles([]);
        // Fill in the street and the province: one tap is enough, nothing to type.
        const place = await placeAt(point);
        if (place) { setPickup(place.address); if (place.province) setPickupProvince(place.province); }
        setLocationBusy(false);
        // The filled-in address says it all; the note is only for when the street was not found.
        if (place) { setNotice(""); return; }
        setNotice(pick(language, { es: "Ubicación obtenida. Comprueba que la dirección de recogida sea correcta.", en: "Pickup coordinates captured. Make sure the pickup address is correct.", ru: "Координаты подачи получены. Проверь, что адрес указан правильно.", fr: "Position obtenue. Vérifiez que l’adresse de prise en charge est correcte.", de: "Abholposition erfasst. Prüfe, ob die Abholadresse stimmt.", it: "Posizione di partenza acquisita. Controlla che l'indirizzo sia corretto.", zh: "已获取上车点坐标，请确认上车地址无误。", nl: "Ophaalplek vastgelegd. Controleer of het adres klopt.", no: "Hentestedet er lagret. Sjekk at adressen stemmer." }));
      },
      () => {
        setLocationBusy(false);
        setNotice(pick(language, { es: "No se pudo obtener tu ubicación. Permite el acceso a la ubicación e inténtalo de nuevo.", en: "Could not get your location. Allow location access and try again.", ru: "Не удалось получить геопозицию. Разреши доступ к местоположению и попробуй снова.", fr: "Position indisponible. Autorisez l’accès à la localisation et réessayez.", de: "Standort nicht verfügbar. Erlaube den Standortzugriff und versuche es erneut.", it: "Impossibile ottenere la posizione. Consenti l'accesso alla posizione e riprova.", zh: "无法获取你的位置，请允许位置访问后重试。", nl: "We konden je locatie niet bepalen. Sta locatie toe en probeer het opnieuw.", no: "Vi fant ikke posisjonen din. Gi tilgang til posisjon og prøv igjen." }));
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 },
    );
  }

  async function requestRide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!pickup.trim() || !destination.trim()) {
      setNotice(t.fillFields);
      return;
    }
    const session = await getTaxiyaSession();
    if (!session) { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ pickup, destination, pickupProvince })); setNotice(t.loginRequired); return; }
    askNotificationPermission();
    if (later) { await bookAhead(session.access_token); return; }
    let coords = pickupCoordinates;
    if (!coords && navigator.geolocation) {
      setLocationBusy(true);
      coords = await new Promise<{ latitude: number; longitude: number; typed?: boolean } | null>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 },
        );
      });
      // The address was typed by hand: the taxi must go there, not to where the phone is (a hotel, a friend, an airport).
      const typed = pickupProvince ? await pointFor(pickup.trim(), pickupProvince) : null;
      if (typed && (!coords || (kmBetween(typed, coords) > 1 && !window.confirm(L({
        es: "Estás lejos de la dirección escrita.\n\nAceptar: recogerte donde estás ahora.\nCancelar: recoger en «" + pickup.trim() + "».",
        en: "You are far from the address you typed.\n\nOK: pick up where you are now.\nCancel: pick up at «" + pickup.trim() + "».",
        ru: "Ты сейчас далеко от написанного адреса.\n\nОК: забрать там, где ты сейчас.\nОтмена: забрать по адресу «" + pickup.trim() + "».",
        fr: "Vous êtes loin de l’adresse saisie.\n\nOK : départ de votre position actuelle.\nAnnuler : départ de «" + pickup.trim() + "».",
        de: "Du bist weit von der eingegebenen Adresse entfernt.\n\nOK: Abholung an deinem Standort.\nAbbrechen: Abholung bei «" + pickup.trim() + "».",
        it: "Sei lontano dall’indirizzo scritto.\n\nOK: partenza da dove sei ora.\nAnnulla: partenza da «" + pickup.trim() + "».",
        zh: "您距离输入的地址较远。\n\n确定：从您当前位置上车。\n取消：从「" + pickup.trim() + "」上车。", nl: "Je bent ver van het adres dat je hebt ingevuld.\n\nOK: ophalen waar je nu bent.\nAnnuleren: ophalen op «" + pickup.trim() + "».", no: "Du er langt fra adressen du skrev.\n\nOK: hent meg der jeg er nå.\nAvbryt: hent meg på «" + pickup.trim() + "».",
      }))))) coords = { ...typed, typed: true };
      setLocationBusy(false);
      if (coords) setPickupCoordinates(coords);
    }
    if (!pickupProvince || !coords) {
      setNotice(t.pickupGpsRequired);
      return;
    }
    setBusy(true);
    try {
      const headers = {
        "Content-Type": "application/json",
        Authorization: "Bearer " + session.access_token,
      };
      let response: Response;
      if (service === "vtc") {
        const quoteResponse = await fetch("/api/trips/book", {
          method: "POST",
          headers,
          body: JSON.stringify({
            action: "quote",
            service_type: "vtc",
            pickup_address: pickup.trim(),
            destination_address: destination.trim(),
            pickup_province: pickupProvince,
            pickup_latitude: coords.latitude,
            pickup_longitude: coords.longitude,
            payment_method: payMethod,
          }),
        });
        const quote = await quoteResponse.json().catch(() => ({})) as {
          quote_token?: string;
          amount_cents?: number;
          error?: string;
        };
        if (!quoteResponse.ok || !quote.quote_token || typeof quote.amount_cents !== "number") {
          throw new Error(quote.error || t.requestError);
        }
        const amount = (quote.amount_cents / 100).toLocaleString(
          TAXIYA_LOCALES[language],
          { style: "currency", currency: "EUR" },
        );
        const confirmation = pick(language, {
          ru: "Цена VTC по рассчитанному маршруту: " + amount + ".\nЦена зафиксирована на 5 минут. Подтверждаешь заказ?",
          fr: "Prix VTC pour cet itinéraire : " + amount + ".\nLe prix est valable 5 minutes. Confirmer la réservation ?",
          en: "VTC price for this route: " + amount + ".\nThe quote is valid for 5 minutes. Confirm the booking?",
          es: "Precio VTC para esta ruta: " + amount + ".\nEl precio es válido durante 5 minutos. ¿Confirmas la reserva?",
          de: "VTC-Preis für diese Strecke: " + amount + ".\nDer Preis gilt 5 Minuten. Buchung bestätigen?",
          it: "Prezzo VTC per questo percorso: " + amount + ".\nIl prezzo è valido per 5 minuti. Confermi la prenotazione?",
          zh: "此路线的 VTC 价格：" + amount + "。\n价格锁定 5 分钟。确认预订吗？", nl: "VTC-prijs voor deze route: " + amount + ".\nDe prijs is 5 minuten geldig. De rit bevestigen?", no: "VTC-pris for denne ruten: " + amount + ".\nPrisen gjelder i 5 minutter. Bekrefte bestillingen?",
        });
        // Show the price on a clear confirmation card instead of a browser pop-up.
        setQuote({ token: quote.quote_token, amount, text: confirmation.split("\n")[1] || "" });
        return;
      } else {
        // The same id is sent again only when this very order is repeated (lost connection); another route or a later order is a new one.
        const route = [pickup.trim(), destination.trim(), pickupProvince].join("|");
        const saved = (() => { try { return JSON.parse(sessionStorage.getItem(REQUEST_KEY) || "null") as { id: string; route: string; at: number } | null; } catch { return null; } })();
        const requestId = saved && saved.route === route && Date.now() - saved.at < 5 * 60_000 ? saved.id : crypto.randomUUID();
        sessionStorage.setItem(REQUEST_KEY, JSON.stringify({ id: requestId, route, at: Date.now() }));
        response = await fetch("/api/trips/book", {
          method: "POST",
          headers,
          body: JSON.stringify({
            action: "taxi_create",
            request_id: requestId,
            service_type: "taxi",
            pickup_address: pickup.trim(),
            destination_address: destination.trim(),
            pickup_province: pickupProvince,
            pickup_latitude: coords.latitude,
            pickup_longitude: coords.longitude,
            pickup_precise: !coords.typed,
            payment_method: payMethod,
          }),
        });
      }
      await finishBooking(response);
    } catch (error) {
      setNotice(friendlyError(error, t.requestError));
    } finally { setBusy(false); }
  }

  /** A taxi for a later day: the address is looked up on the map, the phone's own position is not asked for. */
  async function bookAhead(token: string) {
    if (!pickupProvince) { setNotice(L({ es: "Elige la provincia", en: "Choose the province", ru: "Выбери провинцию", fr: "Choisissez la province", de: "Wähle die Provinz", it: "Scegli la provincia", zh: "选择省份", nl: "Kies de provincie", no: "Velg provins" })); return; }
    if (!bookDay || !bookTime) { setNotice(bookingReason(language, "BAD_TIME")); return; }
    setBusy(true); setNotice("");
    try {
      const point = pickupCoordinates || await pointFor(pickup.trim(), pickupProvince);
      if (!point) { setNotice(rideText(language, "notFound")); return; }
      const fields = {
        local_time: bookDay + "T" + bookTime, pickup_address: pickup.trim(), destination_address: destination.trim(), pickup_province: pickupProvince,
        pickup_latitude: point.latitude, pickup_longitude: point.longitude, pickup_precise: !!pickupCoordinates && !pickupCoordinates.typed, payment_method: payMethod,
      };
      // The same booking sent twice (lost connection) keeps its id, so it is never made twice.
      const key = JSON.stringify(fields);
      if (bookingId.current?.key !== key) bookingId.current = { id: crypto.randomUUID(), key };
      const response = await fetch("/api/reservations", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ action: "create", id: bookingId.current.id, ...fields }) });
      if (!response.ok) {
        const failure = await response.json().catch(() => null) as { code?: string } | null;
        setNotice(bookingReason(language, failure?.code));
        return;
      }
      bookingId.current = null;
      router.push("/trips");
    } catch (error) { setNotice(friendlyError(error, rideText(language, "failed"))); }
    finally { setBusy(false); }
  }

  function chooseLater() {
    const day = (days: number) => new Date(Date.now() + days * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
    if (!bookDay) setBookDay(day(1));
    setLater(true); setService("taxi"); setQuote(null); setNotice("");
  }

  async function finishBooking(response: Response) {
    if (!response.ok) {
      const result = await response.json().catch(() => ({})) as { error?: string; code?: string };
      if (result.code === "RATING_REQUIRED" || result.code === "ACTIVE_TRIP") {
        setNotice(result.code === "ACTIVE_TRIP" ? translateBookingError(result.error, language, t.requestError) : t.ratingRequired);
        window.setTimeout(() => router.push("/trips"), 2500);
        return;
      }
      throw new Error(translateBookingError(result.error, language, t.requestError));
    }
    const created = await response.json().catch(() => ({})) as { trip_id?: string };
    if (!created.trip_id) throw new Error(t.requestError);
    sessionStorage.removeItem(REQUEST_KEY);
    setNotice(t.ready);
    setPickup(""); setDestination(""); setPickupCoordinates(null); setNearbyVehicles([]);
    router.push("/trips");
  }

  async function confirmQuote() {
    if (!quote || busy) return;
    const session = await getTaxiyaSession();
    if (!session) { setNotice(t.loginRequired); setQuote(null); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/trips/book", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ action: "create", quote_token: quote.token, payment_method: payMethod }),
      });
      setQuote(null);
      await finishBooking(response);
    } catch (error) {
      setNotice(friendlyError(error, t.requestError));
    } finally { setBusy(false); }
  }

  const serviceRows: [Service, React.ReactNode, string, string][] = [
    ["taxi", <TaxiIcon key="taxi" />, "Taxi", t.taxiSub],
    ...(VTC_ENABLED ? [["vtc", <VtcIcon key="vtc" />, "VTC", t.vtcSub] as [Service, React.ReactNode, string, string]] : []),
  ];
  const officialTaxi = L({ es: "Taxi oficial con taxímetro y licencia", en: "Licensed taxi with official meter", ru: "Официальное такси со счётчиком и лицензией", fr: "Taxi officiel avec compteur et licence", de: "Offizielles Taxi mit Taxameter und Lizenz", it: "Taxi ufficiale con tassametro e licenza", zh: "持牌正规出租车，按计价器收费", nl: "Taxi met vergunning en officiële taximeter", no: "Taxi med løyve og offisielt taksameter" });
  const benefits = VTC_ENABLED ? t.benefits : [L({ es: "Taxis oficiales", en: "Official taxis", ru: "Только официальные такси", fr: "Taxis officiels", de: "Offizielle Taxis", it: "Taxi ufficiali", zh: "正规出租车", nl: "Officiële taxi's", no: "Offisielle taxier" }), ...t.benefits.slice(1)];
  const ready = pickup.trim().length > 0 && destination.trim().length > 0 && !!pickupProvince;
  const bookedFor = bookDay && bookTime ? new Date(bookDay + "T" + bookTime + ":00Z").toLocaleString(TAXIYA_LOCALES[language], { timeZone: "UTC", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
  const stepNow = !pickup.trim() ? 1 : !destination.trim() ? 2 : !pickupProvince ? 3 : 4;
  const stepHint = [
    L({ es: "Pulsa «Estoy aquí» o escribe dónde estás", en: "Tap «I'm here» or type where you are", ru: "Нажми «Я здесь» или напиши, где ты", fr: "Appuyez sur «Je suis ici» ou indiquez où vous êtes", de: "Tippe «Ich bin hier» oder gib deinen Standort ein", it: "Tocca «Sono qui» o scrivi dove sei", zh: "点击「我在这里」或输入你的位置", nl: "Tik op «Ik ben hier» of typ waar je bent", no: "Trykk «Jeg er her» eller skriv hvor du er" }),
    L({ es: "Escribe a dónde quieres ir", en: "Type where you want to go", ru: "Напиши, куда хочешь поехать", fr: "Indiquez où vous voulez aller", de: "Gib ein, wohin du willst", it: "Scrivi dove vuoi andare", zh: "输入你要去的地方", nl: "Typ waar je heen wilt", no: "Skriv hvor du skal" }),
    L({ es: "Elige la provincia", en: "Choose the province", ru: "Выбери провинцию", fr: "Choisissez la province", de: "Wähle die Provinz", it: "Scegli la provincia", zh: "选择省份", nl: "Kies de provincie", no: "Velg provins" }),
    L({ es: "¡Todo listo! Pulsa el botón rojo", en: "All set! Press the red button", ru: "Всё готово! Нажми красную кнопку", fr: "C'est prêt ! Appuyez sur le bouton rouge", de: "Fertig! Drücke den roten Knopf", it: "Tutto pronto! Premi il pulsante rosso", zh: "准备好了！点击红色按钮", nl: "Alles klaar! Druk op de rode knop", no: "Alt klart! Trykk på den røde knappen" }),
  ][stepNow - 1];

  return (
    <main className="ty-app !pb-0 relative isolate min-h-screen bg-[#FFCC00] text-[#14151A]">

      {/* Full-bleed live map behind everything */}
      <div className="fixed inset-x-0 top-0 z-0 h-[48dvh] lg:h-[100dvh]">
        {onClient && role !== "driver" && <SpainMap variant="hero" zoomControl={false} vehicles={nearbyVehicles} pickup={pickupCoordinates} language={language} onLocate={capturePickupLocation} />}
      </div>

      <div className="relative z-[900]"><TopBar /></div>

      {/* The wrapper lets taps through to the map; only the order form takes them. */}
      <div className="pointer-events-none relative z-[700] mx-auto max-w-6xl lg:px-6 lg:pt-6">
        {/* Desktop headline floating over the map */}
        <section className="pointer-events-none absolute right-6 top-10 hidden max-w-md text-right text-white lg:block">
          <p className="ty-rise ty-chip ml-auto bg-[#E2001A] text-white"><span className="ty-live-dot" />{t.eyebrow}</p>
          <h1 className="ty-rise ty-rise-1 mt-4 text-6xl font-black leading-[0.95] tracking-[-0.04em] text-[#14151A] [text-shadow:0_0_14px_#fff,0_0_14px_#fff,0_0_28px_#fff]">{t.heroA}<br /><span className="text-[#E2001A]">{t.heroB}</span></h1>
        </section>

        <div className="h-[36dvh] lg:hidden" />

        <form onSubmit={requestRide} className="ty-sheet ty-sheet-in pointer-events-auto relative px-4 pb-8 pt-3 sm:px-6 lg:max-w-[460px] lg:rounded-[32px]">
          <div className="ty-handle mb-4" aria-hidden="true" />

          <h2 className="text-[30px] font-black leading-tight tracking-[-0.03em]">{L({ es: "¿A dónde vamos?", en: "Where to?", ru: "Куда едем?", fr: "On va où ?", de: "Wohin geht's?", it: "Dove andiamo?", zh: "去哪里？", nl: "Waar gaan we heen?", no: "Hvor skal vi?" })}</h2>

          {/* Simple progress guide: one action at a time */}
          <div className="mt-3 flex items-center gap-3 rounded-2xl border-2 border-[#E2001A] bg-[#FFF3C4] px-4 py-3" aria-live="polite">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#E2001A] text-lg font-black text-white">{stepNow}</span>
            <div className="min-w-0 flex-1">
              <div className="flex gap-1.5" aria-hidden="true">{[1, 2, 3, 4].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${n < stepNow ? "bg-[#E2001A]" : n === stepNow ? "bg-[#FFCC00]" : "bg-[#E3E5EA]"}`} />)}</div>
              <p className="mt-1.5 text-[16px] font-bold leading-snug">{stepHint}</p>
            </div>
          </div>

          {/* Now or on a later day */}
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-2xl bg-[#F1F2F5] p-1" role="radiogroup">
            {([[false, "🚕 " + rideText(language, "now")], [true, "🗓 " + rideText(language, "later")]] as const).map(([value, label]) => (
              <button key={String(value)} type="button" role="radio" aria-checked={later === value} onClick={() => value ? chooseLater() : (setLater(false), setNotice(""))} className={`min-h-[52px] rounded-xl text-[17px] font-extrabold ${later === value ? "bg-[#E2001A] text-white shadow-[0_6px_16px_-8px_rgba(0,0,0,0.45)]" : "text-[#5B5F6B]"}`}>{label}</button>
            ))}
          </div>
          {later && <div className="ty-pop mt-3 rounded-3xl border-2 border-[#E2001A] bg-[#FFF8D6] p-4">
            <div className="grid grid-cols-2 gap-2">
              <label className="min-w-0 text-[15px] font-extrabold">{rideText(language, "day")}
                <input id="bookDay" type="date" required value={bookDay} min={new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" })} max={new Date(new Date().getTime() + 60 * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" })} onChange={(e) => { setBookDay(e.target.value); setNotice(""); }} className="mt-1 block min-h-[54px] w-full min-w-0 appearance-none rounded-xl border-2 border-[#EEF0F3] bg-white px-2 text-[16px] font-bold" />
              </label>
              <label className="min-w-0 text-[15px] font-extrabold">{rideText(language, "time")}
                <input id="bookTime" type="time" required value={bookTime} onChange={(e) => { setBookTime(e.target.value); setNotice(""); }} className="mt-1 block min-h-[54px] w-full min-w-0 appearance-none rounded-xl border-2 border-[#EEF0F3] bg-white px-2 text-[16px] font-bold" />
              </label>
            </div>
            <p className="mt-2 text-[14px] font-medium text-[#5B5F6B]">{rideText(language, "spainTime")}</p>
          </div>}

          {/* Route card */}
          <div className="relative mt-4 overflow-hidden rounded-3xl border-2 border-[#EEF0F3] bg-white">
            <span aria-hidden="true" className="absolute left-[35px] top-[46px] z-10 h-[38px] w-[2px] bg-[repeating-linear-gradient(#C9CDD5_0_4px,transparent_4px_8px)]" />
            <div className={`flex items-center gap-3 border-l-[6px] px-4 py-3 transition-colors duration-500 ${stepNow === 1 ? "border-[#E2001A] bg-[#FFF8D6]" : "border-transparent"}`}>
              <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#E2001A]"><span className="h-2.5 w-2.5 rounded-full bg-[#FFCC00]" /></span>
              <label htmlFor="pickup" className="sr-only">{t.pickup}</label>
              <input id="pickup" required maxLength={300} autoComplete="street-address" value={pickup} onChange={(e) => { setPickup(e.target.value); setPickupCoordinates(null); setNearbyVehicles([]); setNotice(""); }} placeholder={later ? t.pickupPh : L({ es: "¿Dónde estás?", en: "Where are you?", ru: "Где ты сейчас?", fr: "Où êtes-vous ?", de: "Wo bist du?", it: "Dove sei?", zh: "你在哪里？", nl: "Waar ben je?", no: "Hvor er du?" })} className="min-w-0 flex-1 bg-transparent py-2.5 text-[18px] font-semibold outline-none !shadow-none placeholder:font-medium placeholder:text-[#8A8F9C]" />
              <button type="button" onClick={capturePickupLocation} disabled={locationBusy} className={`flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-extrabold ${pickupCoordinates ? "bg-[#16A34A] text-white" : "bg-[#FFCC00] text-[#111]"} disabled:opacity-60`}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true" className={locationBusy ? "animate-spin" : ""}><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2.5" fill="currentColor" /><path d="M12 1v4M12 19v4M1 12h4M19 12h4" /></svg>
                {pickupCoordinates ? "GPS ✓" : L({ es: "Estoy aquí", en: "I'm here", ru: "Я здесь", fr: "Je suis ici", de: "Ich bin hier", it: "Sono qui", zh: "我在这里", nl: "Ik ben hier", no: "Jeg er her" })}
              </button>
            </div>
            <div className="mx-4 h-px bg-[#EEF0F3]" />
            <div className={`flex items-center gap-3 border-l-[6px] px-4 py-3 transition-colors duration-500 ${stepNow === 2 ? "border-[#E2001A] bg-[#FFF8D6]" : "border-transparent"}`}>
              <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#FFCC00] ring-2 ring-[#E2001A]"><span className="h-2.5 w-2.5 rounded-sm bg-[#E2001A]" /></span>
              <label htmlFor="destination" className="sr-only">{t.destination}</label>
              <input id="destination" required maxLength={300} value={destination} onChange={(e) => { setDestination(e.target.value); setNotice(""); }} placeholder={L({ es: "¿A dónde vas?", en: "Where to?", ru: "Куда едем?", fr: "Où allez-vous ?", de: "Wohin?", it: "Dove vai?", zh: "去哪里？", nl: "Waar gaan we heen?", no: "Hvor skal vi?" })} className="min-w-0 flex-1 bg-transparent py-2.5 text-[18px] font-semibold outline-none !shadow-none placeholder:font-medium placeholder:text-[#8A8F9C]" />
            </div>
            <div className="mx-4 h-px bg-[#EEF0F3]" />
            <div className={`flex items-center gap-3 border-l-[6px] px-4 py-2 transition-colors duration-500 ${stepNow === 3 ? "border-[#E2001A] bg-[#FFF8D6]" : "border-transparent"}`}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#5B5F6B" strokeWidth="2" aria-hidden="true" className="shrink-0"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z" /><path d="M9 3v15M15 6v15" /></svg>
              <label htmlFor="pickupProvince" className="sr-only">{t.pickupProvince}</label>
              <select id="pickupProvince" required value={pickupProvince} onChange={(e) => { setPickupProvince(e.target.value); setNearbyVehicles([]); setNotice(""); }} className="min-w-0 flex-1 bg-transparent py-2.5 text-[17px] font-semibold text-[#14151A] outline-none !shadow-none"><option value="">{t.pickupProvince}</option>{spanishProvinces.map((province) => <option key={province} value={province}>{province}</option>)}</select>
            </div>
          </div>

          {/* Service cards */}
          {!VTC_ENABLED || later ? (
            <div className="mt-5 flex items-center gap-4 rounded-3xl border-2 border-[#E2001A] bg-[#FFF8D6] p-4">
              <span className="shrink-0"><TaxiIcon /></span>
              <span><span className="block text-[21px] font-black leading-none">Taxi</span><span className="mt-1 block text-[15px] font-semibold leading-tight text-[#5B5F6B]">{officialTaxi}</span></span>
            </div>
          ) : <>
          <p className="mt-6 text-[13px] font-extrabold uppercase tracking-[0.12em] text-[#5B5F6B]">{t.serviceLabel}</p>
          <div className="mt-2 grid grid-cols-2 gap-3" role="radiogroup" aria-label={t.serviceLabel}>
            {serviceRows.map(([value, icon, title, sub]) => {
              const on = service === value;
              return (
                <button key={value} type="button" role="radio" aria-checked={on} onClick={() => { setService(value); setNotice(""); setQuote(null); }} className={`relative flex flex-col items-start gap-2 rounded-3xl border-2 p-4 text-left ${on ? "border-[#E2001A] bg-[#FFF8D6] shadow-[0_14px_30px_-16px_rgba(226,0,26,0.6)]" : "border-[#EEF0F3] bg-white"}`}>
                  <span className={`transition-transform duration-500 ${on ? "translate-x-1 scale-110" : ""}`}>{icon}</span>
                  <span className="block text-[21px] font-black leading-none">{title}</span>
                  <span className="block text-[14px] font-medium leading-tight text-[#5B5F6B]">{sub}</span>
                  {on && <span className="ty-pop absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-[#E2001A] text-white"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg></span>}
                </button>
              );
            })}
          </div>
          </>}

          {/* Payment segmented control */}
          <p className="mt-5 text-[13px] font-extrabold uppercase tracking-[0.12em] text-[#5B5F6B]">{L({ es: "Pagas al conductor en el coche", en: "You pay the driver in the car", ru: "Платишь водителю в машине", fr: "Vous payez le chauffeur", de: "Du zahlst im Auto", it: "Paghi l'autista in auto", zh: "在车上付款给司机", nl: "Je betaalt de chauffeur in de auto", no: "Du betaler sjåføren i bilen" })}</p>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-2xl bg-[#F1F2F5] p-1" role="radiogroup">
            {([["in_car_card", <CardIcon key="card" />, L({ es: "Tarjeta", en: "Card", ru: "Картой", fr: "Carte", de: "Karte", it: "Carta", zh: "刷卡", nl: "Kaart", no: "Kort" })], ["in_car_cash", <CashIcon key="cash" />, L({ es: "Efectivo", en: "Cash", ru: "Наличными", fr: "Espèces", de: "Bar", it: "Contanti", zh: "现金", nl: "Contant", no: "Kontant" })]] as const).map(([value, icon, label]) => (
              <button key={value} type="button" role="radio" aria-checked={payMethod === value} onClick={() => setPayMethod(value)} className={`flex min-h-[52px] items-center justify-center gap-2 rounded-xl text-[16px] font-extrabold ${payMethod === value ? "bg-white text-[#14151A] shadow-[0_6px_16px_-8px_rgba(0,0,0,0.45)]" : "text-[#5B5F6B]"}`}>
                {icon}{label}
              </button>
            ))}
          </div>

          {quote ? (
            <div className="ty-pop mt-6 rounded-3xl bg-[#E2001A] p-5 text-white">
              <p className="text-[14px] font-bold text-white/85">VTC · {L({ es: "Precio cerrado", en: "Fixed price", ru: "Фиксированная цена", fr: "Prix fixe", de: "Festpreis", it: "Prezzo fisso", zh: "固定价格", nl: "Vaste prijs", no: "Fastpris" })}</p>
              <p className="mt-1 text-5xl font-black tracking-tight text-[#FFCC00]">{quote.amount}</p>
              <p className="mt-2 text-[15px] leading-snug text-white">{quote.text}</p>
              <div className="mt-5 grid grid-cols-[1fr_auto] gap-2">
                <button type="button" onClick={() => void confirmQuote()} disabled={busy} className="ty-btn ty-btn-dark text-lg">{busy ? t.sending : L({ es: "Confirmar VTC", en: "Confirm VTC", ru: "Подтвердить", fr: "Confirmer", de: "Bestätigen", it: "Conferma", zh: "确认", nl: "VTC bevestigen", no: "Bekreft VTC" })}</button>
                <button type="button" onClick={() => setQuote(null)} className="ty-btn bg-white/20 px-4 text-white">✕</button>
              </div>
            </div>
          ) : (
            <button type="submit" disabled={busy} className={`ty-btn ty-btn-primary mt-6 w-full !min-h-[64px] !rounded-[22px] text-[20px] ${ready ? "ring-4 ring-[#FFCC00] ring-offset-2 animate-[ty-ready_1100ms_ease-out_infinite]" : ""}`}>
              {busy ? <span className="h-6 w-6 animate-spin rounded-full border-[3px] border-white/30 border-t-white" /> : <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 11l1.5-4.5A3 3 0 0 1 9.4 4.5h5.2a3 3 0 0 1 2.9 2L19 11a2 2 0 0 1 2 2v4a1 1 0 0 1-1 1h-1a2 2 0 0 1-4 0H9a2 2 0 0 1-4 0H4a1 1 0 0 1-1-1v-4a2 2 0 0 1 2-2zm2.1 0h9.8l-1.2-3.6a1 1 0 0 0-1-.7H9.3a1 1 0 0 0-1 .7z" /></svg>}
              {busy ? t.sending : later ? rideText(language, "bookFor") + " " + bookedFor : service === "taxi" ? L({ es: "Pedir Taxi", en: "Request Taxi", ru: "Заказать такси", fr: "Commander un taxi", de: "Taxi bestellen", it: "Chiama taxi", zh: "叫出租车", nl: "Taxi bestellen", no: "Bestill taxi" }) : L({ es: "Ver precio VTC", en: "See VTC price", ru: "Узнать цену VTC", fr: "Voir le prix VTC", de: "VTC-Preis ansehen", it: "Vedi prezzo VTC", zh: "查看 VTC 价格", nl: "VTC-prijs bekijken", no: "Se VTC-pris" })}
            </button>
          )}
          {notice && <p ref={noticeRef} role="status" className="ty-pop mt-4 flex gap-3 rounded-2xl bg-[#FFF4D1] p-4 text-[16px] font-semibold leading-6 text-[#5A3B00]"><span aria-hidden="true" className="text-xl">💡</span><span>{notice}</span></p>}

          {role === "guest" && <><div className="mt-5 grid grid-cols-2 gap-2">
            <Link href="/login" className="ty-btn ty-btn-ghost !min-h-[52px] text-[16px]">{t.login}</Link>
            <Link href="/register" className="ty-btn ty-btn-dark !min-h-[52px] text-[16px]">{L({ es: "Crear cuenta", en: "Sign up", ru: "Регистрация", fr: "S'inscrire", de: "Registrieren", it: "Registrati", zh: "注册", nl: "Aanmelden", no: "Ny konto" })}</Link>
          </div>
          <Link href="/register?role=driver" className="mt-3 flex items-center justify-between rounded-2xl bg-[#E2001A] px-4 py-4 text-white">
            <span className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFCC00] text-[#111]"><TaxiyaPin size={30} /></span><span><span className="block text-[16px] font-extrabold">{L({ es: "¿Eres conductor?", en: "Are you a driver?", ru: "Ты водитель?", fr: "Vous êtes chauffeur ?", de: "Bist du Fahrer?", it: "Sei un autista?", zh: "你是司机吗？", nl: "Ben je chauffeur?", no: "Er du sjåfør?" })}</span><span className="block text-[14px] text-white/90">{t.driverNote}</span></span></span>
            <span aria-hidden="true" className="text-2xl text-[#FFCC00]">→</span>
          </Link></>}
        </form>
      </div>

      {/* Below the fold: trust, how it works, install */}
      <div className="relative z-[600] bg-[#FFCC00] pb-28 lg:mt-10 lg:pb-10">
        <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6"><div className="max-w-xl"><InstallAppButton language={language} /></div></div>

        <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
          <div className="flex flex-wrap gap-2">
            {benefits.map((benefit) => <span key={benefit} className="ty-chip bg-white !text-[14px] text-[#14151A] shadow-sm"><span className="text-[#E2001A]">✓</span> {benefit}</span>)}
          </div>
        </section>

        <section id="como-funciona" className="px-4 py-12 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <p className="text-[13px] font-extrabold uppercase tracking-[0.16em] text-[#B8000F]">{t.sectionEyebrow}</p>
            <h2 className="mt-2 text-4xl font-black tracking-[-0.03em] text-[#E2001A]">{t.sectionTitle}</h2>
            <div className="mt-7 grid gap-3 md:grid-cols-3">
              {t.stepsTitle.map((title, index) => (
                <article key={title} className={`ty-rise ty-rise-${index + 1} rounded-[28px] border-l-[8px] border-[#E2001A] bg-white p-6 text-[#14151A] shadow-[0_14px_30px_-18px_rgba(0,0,0,0.45)]`}>
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#E2001A] text-xl font-black text-white">{index + 1}</span>
                  <h3 className="mt-5 text-2xl font-extrabold">{title}</h3>
                  <p className="mt-2 text-[17px] leading-7 text-[#3D3F46]">{t.stepsText[index]}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6"><RideFeatures language={language} /></section>

        <DownloadQr language={language} />
      </div>

      <BottomNav />
    </main>
  );
}

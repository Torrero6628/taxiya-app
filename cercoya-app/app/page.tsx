"use client";

import { getTaxiyaSession } from "@/lib/taxiya-session";
import { launchProvinces as spanishProvinces } from "@/lib/spanish-coverage";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import SpainMap, { type NearbyVehicleMarker } from "./components/SpainMap";
import InstallAppButton from "./components/InstallAppButton";
import DownloadQr from "./components/DownloadQr";
import HeroTaxi from "./components/HeroTaxi";
import { CardIcon, CashIcon, TaxiIcon, TaxiyaPin, TaxiyaWordmark, VtcIcon } from "./components/TaxiyaLogo";
import { TAXIYA_LANGUAGES, TAXIYA_LOCALES, type TaxiyaLanguage, pick, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

type Service = "taxi" | "vtc";
type Tab = "ride" | "driver";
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
  }, de: {"navHow":"So funktioniert es","navDrivers":"Fahrer","switchDriver":"Fahrten annehmen","switchPassenger":"Ich bin Fahrgast","eyebrow":"Intelligente Mobilität in Spanien","heroA":"Deine Fahrt.","heroB":"Dein Weg.","intro":"Finde ein Taxi oder einen VTC, wann immer du eines brauchst. Wir verbinden Fahrgäste und Fahrer, damit du dich in Spanien leichter bewegst.","rideTab":"Ich brauche eine Fahrt","driverTab":"Fahrten annehmen","serviceLabel":"Wähle deinen Service","taxiSub":"Taxiservice","vtcSub":"Mietwagen mit Fahrer","pickup":"Abholort","pickupPh":"Wo sollen wir dich abholen?","pickupProvince":"Provinz der Abholung","pickupProvincePh":"z. B. Madrid, Alicante, Valencia","destination":"Ziel","destinationPh":"Wohin möchtest du?","search":"Fahrzeug suchen","fillFields":"Bitte gib Abholort und Ziel ein.","pickupGpsRequired":"Wähle die Provinz und bestätige den Abholpunkt per GPS, bevor du ein Fahrzeug anforderst.","ratingRequired":"Bitte bewerte deine letzte Fahrt (1 bis 5 Sterne), bevor du eine neue anforderst.","ready":"Anfrage gesendet. Wir suchen ein verfügbares Fahrzeug.","loginRequired":"Melde dich an, um eine Fahrt anzufordern.","sending":"Anfrage wird gesendet…","requestError":"Deine Anfrage konnte nicht gesendet werden. Bitte versuche es erneut.","login":"Anmelden","myTrips":"Meine Fahrten","driverTitle":"Fahre mit TAXIYA","driverText":"Registriere dein Fahrzeug, lege deine Verfügbarkeit fest und erhalte Fahrtanfragen. Taxi- und VTC-Lizenzen werden gesondert geprüft.","driverCta":"Mehr erfahren","driverNote":"Erstelle hier dein Fahrerkonto und registriere dein Fahrzeug.","benefits":["Taxi & VTC","Geprüfte Fahrer","50 Provinzen + Ceuta und Melilla"],"mapLabel":"TAXIYA · Spanien","mapTitle":"Deine Mobilität, vernetzt","mapSub":"Eine Plattform. Zwei Services.","mapChoose":"Wähle, wie du reisen möchtest.","steps":["ANFRAGEN","WÄHLEN","FAHREN"],"twoServices":"Zwei Services","sectionEyebrow":"Einfach von Anfang an","sectionTitle":"So funktioniert TAXIYA","stepsTitle":["Ziel eingeben","Fahrzeug finden","Fahrt genießen"],"stepsText":["Sag uns, wo du bist und wohin du möchtest.","Wir verbinden deine Anfrage mit verfügbaren Angeboten.","Fahre mit geprüften Fahrern und Fahrzeugen."],"footer":"Vernetzte Mobilität in 50 Provinzen + Ceuta und Melilla.","footerTag":"Taxi & VTC · Fahrerprüfung","rights":"Alle Rechte vorbehalten.","noticeDriver":"Du kannst hier jetzt dein Fahrerkonto erstellen und dein Fahrzeug registrieren."}, it: {"navHow":"Come funziona","navDrivers":"Autisti","switchDriver":"Accetta corse","switchPassenger":"Sono un passeggero","eyebrow":"Mobilità intelligente in Spagna","heroA":"Il tuo viaggio.","heroB":"A modo tuo.","intro":"Trova un taxi o un NCC quando ti serve. Colleghiamo passeggeri e autisti per muoversi in Spagna più facilmente.","rideTab":"Mi serve una corsa","driverTab":"Accetta corse","serviceLabel":"Scegli il servizio","taxiSub":"Servizio taxi","vtcSub":"Noleggio con conducente","pickup":"Punto di partenza","pickupPh":"Dove ti veniamo a prendere?","pickupProvince":"Provincia di partenza","pickupProvincePh":"es. Madrid, Alicante, Valencia","destination":"Destinazione","destinationPh":"Dove vuoi andare?","search":"Cerca un veicolo","fillFields":"Inserisci il punto di partenza e la destinazione.","pickupGpsRequired":"Seleziona la provincia e conferma il punto di partenza con il GPS prima di richiedere un veicolo.","ratingRequired":"Valuta la corsa precedente (da 1 a 5 stelle) prima di richiederne una nuova.","ready":"Richiesta inviata. Stiamo cercando un veicolo disponibile.","loginRequired":"Accedi per richiedere una corsa.","sending":"Invio della richiesta…","requestError":"Impossibile inviare la richiesta. Riprova.","login":"Accedi","myTrips":"Le mie corse","driverTitle":"Guida con TAXIYA","driverText":"Registra il tuo veicolo, imposta la disponibilità e ricevi richieste di corsa. Le licenze taxi e VTC vengono verificate separatamente.","driverCta":"Voglio saperne di più","driverNote":"Crea qui il tuo account autista e registra il veicolo.","benefits":["Taxi & VTC","Autisti verificati","50 province + Ceuta e Melilla"],"mapLabel":"TAXIYA · Spagna","mapTitle":"La tua mobilità, connessa","mapSub":"Una piattaforma. Due servizi.","mapChoose":"Scegli come vuoi viaggiare.","steps":["RICHIEDI","SCEGLI","VIAGGIA"],"twoServices":"Due servizi","sectionEyebrow":"Semplice fin dall'inizio","sectionTitle":"Come funziona TAXIYA","stepsTitle":["Inserisci la destinazione","Trova il veicolo","Goditi il viaggio"],"stepsText":["Dicci dove sei e dove vuoi andare.","Abbiniamo la tua richiesta alle opzioni disponibili.","Viaggia con autisti e veicoli verificati."],"footer":"Mobilità connessa in 50 province + Ceuta e Melilla.","footerTag":"Taxi & VTC · Verifica autisti","rights":"Tutti i diritti riservati.","noticeDriver":"Ora puoi creare qui il tuo account autista e registrare il veicolo."}, zh: {"navHow":"使用方法","navDrivers":"司机","switchDriver":"接单","switchPassenger":"我是乘客","eyebrow":"西班牙智能出行","heroA":"你的旅程，","heroB":"随你而行。","intro":"随时叫出租车或网约车（VTC）。我们连接乘客与司机，让你在西班牙出行更方便。","rideTab":"我要叫车","driverTab":"接单","serviceLabel":"选择服务","taxiSub":"出租车服务","vtcSub":"带司机租车（VTC）","pickup":"上车地点","pickupPh":"我们去哪里接你？","pickupProvince":"上车省份","pickupProvincePh":"例如 Madrid、Alicante、Valencia","destination":"目的地","destinationPh":"你要去哪里？","search":"寻找车辆","fillFields":"请输入上车地点和目的地。","pickupGpsRequired":"叫车前请选择省份并用 GPS 确认上车点。","ratingRequired":"叫新车前请先为上一次行程评分（1 至 5 星）。","ready":"请求已发送，正在寻找可用车辆。","loginRequired":"请登录后叫车。","sending":"正在发送请求…","requestError":"请求发送失败，请重试。","login":"登录","myTrips":"我的行程","driverTitle":"加入 TAXIYA 当司机","driverText":"登记车辆、设置接单状态即可接收订单。出租车和 VTC 许可证将单独审核。","driverCta":"了解更多","driverNote":"在这里创建司机账户并登记车辆。","benefits":["出租车 & VTC","认证司机","50 个省 + 休达和梅利利亚"],"mapLabel":"TAXIYA · 西班牙","mapTitle":"出行，一网相连","mapSub":"一个平台，两种服务。","mapChoose":"选择你的出行方式。","steps":["叫车","选择","出发"],"twoServices":"两种服务","sectionEyebrow":"从一开始就很简单","sectionTitle":"TAXIYA 如何运作","stepsTitle":["输入目的地","找到车辆","享受旅程"],"stepsText":["告诉我们你在哪里、要去哪里。","我们为你的请求匹配可用车辆。","乘坐经过认证的司机和车辆出行。"],"footer":"覆盖 50 个省 + 休达和梅利利亚的互联出行。","footerTag":"出租车 & VTC · 司机认证","rights":"版权所有。","noticeDriver":"你现在可以在这里创建司机账户并登记车辆。"},
} as const;

export default function Home() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("ride");
  const [service, setService] = useState<Service>("taxi");
  const [payMethod, setPayMethod] = useState<"in_car_card" | "in_car_cash">("in_car_card");
  const [language, setLanguage] = useTaxiyaLanguage();
  const [pickup, setPickup] = useState("");
  const [pickupProvince, setPickupProvince] = useState("");
  const [destination, setDestination] = useState("");
  const [pickupCoordinates, setPickupCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [nearbyVehicles, setNearbyVehicles] = useState<NearbyVehicleMarker[]>([]);
  const [locationBusy, setLocationBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const t = copy[language];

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
      setNotice(pick(language, { es: "Este navegador no admite la geolocalización.", en: "Geolocation is not supported by this browser.", ru: "Геолокация не поддерживается этим браузером.", fr: "La géolocalisation n’est pas prise en charge.", de: "Dieser Browser unterstützt keine Standortbestimmung.", it: "Questo browser non supporta la geolocalizzazione.", zh: "此浏览器不支持定位。" }));
      return;
    }
    setLocationBusy(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setPickupCoordinates({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        setNearbyVehicles([]);
        setLocationBusy(false);
        setNotice(pick(language, { es: "Ubicación obtenida. Comprueba que la dirección de recogida sea correcta.", en: "Pickup coordinates captured. Make sure the pickup address is correct.", ru: "Координаты подачи получены. Проверь, что адрес указан правильно.", fr: "Position obtenue. Vérifiez que l’adresse de prise en charge est correcte.", de: "Abholposition erfasst. Prüfe, ob die Abholadresse stimmt.", it: "Posizione di partenza acquisita. Controlla che l'indirizzo sia corretto.", zh: "已获取上车点坐标，请确认上车地址无误。" }));
      },
      () => {
        setLocationBusy(false);
        setNotice(pick(language, { es: "No se pudo obtener tu ubicación. Permite el acceso a la ubicación e inténtalo de nuevo.", en: "Could not get your location. Allow location access and try again.", ru: "Не удалось получить геопозицию. Разреши доступ к местоположению и попробуй снова.", fr: "Position indisponible. Autorisez l’accès à la localisation et réessayez.", de: "Standort nicht verfügbar. Erlaube den Standortzugriff und versuche es erneut.", it: "Impossibile ottenere la posizione. Consenti l'accesso alla posizione e riprova.", zh: "无法获取你的位置，请允许位置访问后重试。" }));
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
    if (!pickupProvince || !pickupCoordinates) {
      setNotice(t.pickupGpsRequired);
      return;
    }
    const session = await getTaxiyaSession();
    if (!session) { setNotice(t.loginRequired); return; }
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
            pickup_latitude: pickupCoordinates.latitude,
            pickup_longitude: pickupCoordinates.longitude,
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
          zh: "此路线的 VTC 价格：" + amount + "。\n价格锁定 5 分钟。确认预订吗？",
        });
        if (!window.confirm(confirmation)) return;
        response = await fetch("/api/trips/book", {
          method: "POST",
          headers,
          body: JSON.stringify({ action: "create", quote_token: quote.quote_token, payment_method: payMethod }),
        });
      } else {
        const requestId = sessionStorage.getItem("taxiya_taxi_request_id") || crypto.randomUUID();
        sessionStorage.setItem("taxiya_taxi_request_id", requestId);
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
            pickup_latitude: pickupCoordinates.latitude,
            pickup_longitude: pickupCoordinates.longitude,
          }),
        });
      }
      if (!response.ok) {
        const result = await response.json().catch(() => ({})) as { error?: string; code?: string };
        if (result.code === "RATING_REQUIRED") {
          setNotice(t.ratingRequired);
          window.setTimeout(() => router.push("/trips"), 2500);
          return;
        }
        throw new Error(result.error || t.requestError);
      }
      const created = await response.json().catch(() => ({})) as { trip_id?: string };
      if (!created.trip_id) throw new Error(t.requestError);
      sessionStorage.removeItem("taxiya_taxi_request_id");
      setNotice(t.ready);
      setPickup(""); setDestination(""); setPickupCoordinates(null); setNearbyVehicles([]);
      router.push("/trips");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.requestError);
    } finally { setBusy(false); }
  }

  return (
    <main className="min-h-screen bg-white text-[#28191A]">
      <header className="sticky top-0 z-30 border-b-4 border-[#AA151B] bg-[#F1BF00]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <a href="#" className="flex items-center gap-2.5" aria-label="TAXIYA">
            <TaxiyaPin size={42} />
            <span className="flex flex-col leading-none"><TaxiyaWordmark className="text-2xl" /><span className="mt-0.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#870F16]">{pick(language, { es: "Tu taxi en España", en: "Your taxi in Spain", ru: "Твоё такси в Испании", fr: "Votre taxi en Espagne", de: "Dein Taxi in Spanien", it: "Il tuo taxi in Spagna", zh: "你在西班牙的出租车" })}</span></span>
          </a>
          <nav className="hidden gap-7 text-sm font-bold text-[#5c1014] md:flex">
            <a href="#como-funciona" className="hover:text-[#AA151B]">{t.navHow}</a>
            <a href="/driver" className="hover:text-[#AA151B]">{t.navDrivers}</a>
          </nav>
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="lang">Language</label>
            <select id="lang" value={language} onChange={(e) => { setLanguage(e.target.value as Language); setNotice(""); }} className="h-11 rounded-full border-2 border-[#AA151B]/20 bg-white px-3 text-sm font-extrabold uppercase text-[#AA151B] outline-none focus:border-[#AA151B]">
              {TAXIYA_LANGUAGES.map((code) => <option key={code} value={code}>{code.toUpperCase()}</option>)}
            </select>
            <a href="/account" aria-label={pick(language, { es: "Mi cuenta", en: "My account", ru: "Личный кабинет", fr: "Mon compte", de: "Mein Konto", it: "Il mio account", zh: "我的账户" })} className="grid h-11 w-11 place-items-center rounded-full bg-white text-[#AA151B] shadow-sm hover:bg-[#FFF7E0]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.6-4 4.6-6 8-6s6.4 2 8 6" /></svg>
            </a>
          </div>
        </div>
        <div className="mx-auto -mt-1 flex max-w-7xl items-center justify-end gap-2 px-4 pb-2.5 sm:px-8">
          <a href="/driver" className="rounded-full bg-[#171717] px-4 py-2 text-xs font-extrabold text-[#F1BF00] hover:bg-black">{t.switchDriver}</a>
        </div>
      </header>

      <section aria-label="TAXIYA" className="relative overflow-hidden bg-[#AA151B]">
        <div aria-hidden="true" className="absolute inset-0 bg-[url('/hero-benidorm.jpg')] bg-cover bg-center opacity-45" />
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(170,21,27,0.55)_0%,rgba(170,21,27,0.25)_45%,rgba(170,21,27,0.85)_100%)]" />
        <div className="relative mx-auto max-w-7xl px-5 pb-28 pt-10 sm:px-8 sm:pt-14 lg:pb-36">
          <p className="inline-flex items-center gap-2 rounded-full bg-[#F1BF00] px-4 py-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#AA151B]"><span className="h-2 w-2 rounded-full bg-[#AA151B]" />{t.eyebrow}</p>
          <h1 className="mt-5 max-w-3xl text-5xl font-black italic leading-[0.95] tracking-tight text-white drop-shadow-[0_4px_10px_rgba(0,0,0,0.35)] sm:text-7xl">
            TAXI<span className="text-[#F1BF00]">YA</span>
          </h1>
          <p className="mt-3 max-w-xl text-2xl font-extrabold text-white drop-shadow sm:text-3xl">{pick(language, { es: "Tu taxi en España", en: "Your taxi in Spain", ru: "Твоё такси в Испании", fr: "Votre taxi en Espagne", de: "Dein Taxi in Spanien", it: "Il tuo taxi in Spagna", zh: "你在西班牙的出租车" })}</p>
          <p className="mt-3 max-w-xl text-base leading-7 text-white/90 sm:text-lg">{t.intro}</p>
          <HeroTaxi className="mt-6 w-full max-w-[520px] drop-shadow-[0_18px_25px_rgba(0,0,0,0.35)] lg:absolute lg:bottom-16 lg:right-8 lg:mt-0 lg:max-w-[560px]" />
        </div>
        <svg aria-hidden="true" viewBox="0 0 1440 120" preserveAspectRatio="none" className="absolute bottom-0 left-0 h-20 w-full sm:h-28">
          <path d="M0 40 C240 0 480 90 720 50 S1200 0 1440 40 V120 H0 Z" fill="#F1BF00" />
          <path d="M0 80 C260 50 520 120 760 90 S1220 60 1440 85 V120 H0 Z" fill="#ffffff" />
        </svg>
      </section>

      <section className="relative mx-auto -mt-10 grid max-w-7xl items-start gap-12 px-5 pb-20 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:pb-28">
        <div>
          <div className="max-w-xl rounded-[2rem] border border-[#F2E7E3] bg-white p-5 shadow-[0_30px_80px_-30px_rgba(170,21,27,0.35)] sm:mt-9 sm:p-7">
            <div className="mb-6 flex rounded-2xl bg-[#F1BF00] p-1.5">
              <button onClick={() => { setTab("ride"); setNotice(""); }} className={`flex-1 rounded-xl px-3 py-3 text-sm font-bold transition ${tab === "ride" ? "bg-[#F1BF00] text-[#AA151B] shadow" : "text-[#625B5B]"}`}>{t.rideTab}</button>
              <a href="/driver" className="flex-1 rounded-xl px-3 py-3 text-center text-sm font-bold text-[#625B5B] transition hover:bg-white hover:text-[#AA151B]">{t.driverTab}</a>
            </div>

            {tab === "ride" ? (
              <form onSubmit={requestRide}>
                <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.13em] text-[#625B5B]">{t.serviceLabel}</p>
                <div className="mb-5 grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => { setService("taxi"); setNotice(""); }} className={`rounded-2xl border p-4 text-left transition ${service === "taxi" ? "border-[#AA151B] bg-[#F1BF00] ring-1 ring-[#AA151B]" : "border-[#F2E7E3] hover:border-[#F1BF00]"}`}>
                    <TaxiIcon /><span className="mt-2 block text-lg font-extrabold">Taxi</span><span className="mt-1 block text-xs text-[#625B5B]">{t.taxiSub}</span>
                  </button>
                  <button type="button" onClick={() => { setService("vtc"); setNotice(""); }} className={`rounded-2xl border p-4 text-left transition ${service === "vtc" ? "border-[#AA151B] bg-[#F1BF00] ring-1 ring-[#AA151B]" : "border-[#F2E7E3] hover:border-[#F1BF00]"}`}>
                    <VtcIcon /><span className="mt-2 block text-lg font-extrabold">VTC</span><span className="mt-1 block text-xs text-[#625B5B]">{t.vtcSub}</span>
                  </button>
                </div>
                <p className="mb-2 text-xs font-extrabold uppercase tracking-[0.13em] text-[#625B5B]">{pick(language, { es: "Pago al conductor en el coche", en: "Pay the driver in the car", ru: "Оплата водителю в машине", fr: "Paiement au chauffeur", de: "Bezahlung beim Fahrer im Auto", it: "Paghi l'autista in auto", zh: "在车上付款给司机" })}</p>
                <div className="mb-5 grid grid-cols-2 gap-3" role="radiogroup">
                  {([["in_car_card", <CardIcon key="card" />, pick(language, { es: "Tarjeta", en: "Card", ru: "Картой", fr: "Carte", de: "Karte", it: "Carta", zh: "刷卡" })], ["in_car_cash", <CashIcon key="cash" />, pick(language, { es: "Efectivo", en: "Cash", ru: "Наличными", fr: "Espèces", de: "Bar", it: "Contanti", zh: "现金" })]] as const).map(([value, icon, label]) => (
                    <button key={value} type="button" role="radio" aria-checked={payMethod === value} onClick={() => setPayMethod(value)} className={`flex min-h-12 items-center gap-2 rounded-2xl border p-3 text-left text-sm font-extrabold transition ${payMethod === value ? "border-[#171717] bg-[#171717] text-white" : "border-[#E8D9D4] text-[#28191A] hover:border-[#AA151B]"}`}>
                      {icon}{label}
                    </button>
                  ))}
                </div>
                <label htmlFor="pickup" className="mb-2 block text-sm font-bold">{t.pickup}</label>
                <input id="pickup" required maxLength={300} autoComplete="street-address" value={pickup} onChange={(e) => { setPickup(e.target.value); setPickupCoordinates(null); setNearbyVehicles([]); setNotice(""); }} placeholder={t.pickupPh} className="mb-3 w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3.5 text-sm outline-none focus:border-[#AA151B] focus:ring-4 focus:ring-[#AA151B]/10" />
                <label htmlFor="pickupProvince" className="mb-2 block text-sm font-bold">{t.pickupProvince}</label>
                <select id="pickupProvince" required value={pickupProvince} onChange={(e) => { setPickupProvince(e.target.value); setPickupCoordinates(null); setNearbyVehicles([]); setNotice(""); }} className="mb-3 w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3.5 text-sm outline-none focus:border-[#AA151B] focus:ring-4 focus:ring-[#AA151B]/10"><option value="">{t.pickupProvincePh}</option>{spanishProvinces.map((province) => <option key={province} value={province}>{province}</option>)}</select>
                <button type="button" onClick={capturePickupLocation} disabled={locationBusy} className="mb-4 rounded-lg border border-[#F1BF00] px-3 py-2 text-xs font-bold text-[#AA151B] disabled:opacity-50">{locationBusy ? (pick(language, { es: "Localizando…", en: "Locating…", ru: "Определяем…", fr: "Localisation…", de: "Standort wird ermittelt…", it: "Localizzazione…", zh: "正在定位…" })) : (pick(language, { es: "Precisar recogida con GPS", en: "Pin pickup with GPS", ru: "Уточнить точку подачи по GPS", fr: "Préciser le départ par GPS", de: "Abholpunkt per GPS festlegen", it: "Fissa la partenza con il GPS", zh: "用 GPS 确定上车点" }))}</button>
                {pickupCoordinates && <p className="mb-4 text-xs text-[#625B5B]">GPS: {pickupCoordinates.latitude.toFixed(5)}, {pickupCoordinates.longitude.toFixed(5)}</p>}
                <label htmlFor="destination" className="mb-2 block text-sm font-bold">{t.destination}</label>
                <input id="destination" required maxLength={300} value={destination} onChange={(e) => { setDestination(e.target.value); setNotice(""); }} placeholder={t.destinationPh} className="w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3.5 text-sm outline-none focus:border-[#AA151B] focus:ring-4 focus:ring-[#AA151B]/10" />
                <button type="submit" disabled={busy} className="mt-5 w-full rounded-2xl bg-[#AA151B] px-5 py-[18px] text-lg font-extrabold text-white shadow-lg shadow-red-900/25 transition hover:-translate-y-0.5 hover:bg-[#870F16] disabled:cursor-wait disabled:opacity-60">{busy ? t.sending : t.search} <span aria-hidden="true">→</span></button>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm font-bold [&>a]:rounded-full [&>a]:border [&>a]:border-[#E8D9D4] [&>a]:px-3 [&>a]:py-2"><a href="/login" className="text-[#AA151B] hover:underline">{t.login}</a><a href="/register" className="text-[#AA151B] hover:underline">{pick(language, { es: "Crear cuenta", en: "Create account", ru: "Создать аккаунт", fr: "Créer un compte", de: "Konto erstellen", it: "Crea account", zh: "创建账户" })}</a><a href="/trips" className="text-[#AA151B] hover:underline">{t.myTrips}</a><a href="/account" className="text-[#AA151B] hover:underline">{pick(language, { es: "Mi cuenta", en: "My account", ru: "Личный кабинет", fr: "Mon compte", de: "Mein Konto", it: "Il mio account", zh: "我的账户" })}</a><a href="/driver" className="text-[#AA151B] hover:underline">{pick(language, { es: "Panel conductor", en: "Driver dashboard", ru: "Кабинет водителя", fr: "Espace chauffeur", de: "Fahrer-Dashboard", it: "Pannello autista", zh: "司机面板" })}</a></div>
                {notice && <p role="status" className="mt-4 rounded-xl bg-[#F1BF00] p-3 text-sm leading-6 text-[#870F16]">{notice}</p>}
              </form>
            ) : (
              <div>
                <div className="rounded-2xl bg-[#F1BF00] p-5">
                  <p className="text-lg font-extrabold">{t.driverTitle}</p>
                  <p className="mt-2 text-sm leading-6 text-[#625B5B]">{t.driverText}</p>
                </div>
                <a href="/register" className="mt-5 block w-full rounded-xl bg-[#AA151B] px-5 py-4 text-center font-extrabold text-white transition hover:bg-[#870F16]">{t.driverCta} →</a>
                <p className="mt-3 text-center text-xs text-[#625B5B]">{t.driverNote}</p>
                {notice && <p role="status" className="mt-4 rounded-xl bg-[#F1BF00] p-3 text-sm leading-6 text-[#870F16]">{notice}</p>}
              </div>
            )}
          </div>
          <div className="mt-6 max-w-xl"><InstallAppButton language={language} /></div>
          <div className="mt-7 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-[#625B5B]">
            {t.benefits.map((benefit) => <span key={benefit} className="inline-flex items-center gap-1.5"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#AA151B" strokeWidth="3" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>{benefit}</span>)}
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[590px]">
          <SpainMap vehicles={nearbyVehicles} pickup={pickupCoordinates} language={language} />
        </div>
      </section>

      <section id="como-funciona" className="border-t border-[#F2E7E3] bg-white px-5 py-16 sm:px-8 lg:py-20">
        <div className="mx-auto max-w-7xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#AA151B]">{t.sectionEyebrow}</p>
          <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{t.sectionTitle}</h2>
          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {t.stepsTitle.map((title, index) => (
              <article key={title} className="rounded-3xl border border-[#F2E7E3] bg-white p-6">
                <span className="text-sm font-black text-[#AA151B]">0{index + 1}</span>
                <h3 className="mt-5 text-lg font-extrabold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#625B5B]">{t.stepsText[index]}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <DownloadQr language={language} />

      <footer id="conductores" className="bg-[#AA151B] px-5 py-10 text-white sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div><p className="text-lg font-black tracking-[0.16em]">TAXIYA</p><p className="mt-1 text-sm text-white/80">{t.footer}</p></div>
          <p className="text-sm text-white/80">{t.footerTag}</p>
          <p className="text-xs text-white/65">© 2026 TAXIYA. {t.rights}</p>
        </div>
      </footer>
    </main>
  );
}

"use client";

import { getTaxiyaSession } from "@/lib/taxiya-session";
import { launchProvinces as spanishProvinces } from "@/lib/spanish-coverage";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SpainMap, { type NearbyVehicleMarker } from "./components/SpainMap";
import InstallAppButton from "./components/InstallAppButton";
import DownloadQr from "./components/DownloadQr";
import { CardIcon, CashIcon, TaxiIcon, TaxiyaPin, VtcIcon } from "./components/TaxiyaLogo";
import { TAXIYA_LANGUAGES, TAXIYA_LOCALES, type TaxiyaLanguage, pick, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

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
  }, de: {"navHow":"So funktioniert es","navDrivers":"Fahrer","switchDriver":"Fahrten annehmen","switchPassenger":"Ich bin Fahrgast","eyebrow":"Intelligente Mobilität in Spanien","heroA":"Deine Fahrt.","heroB":"Dein Weg.","intro":"Finde ein Taxi oder einen VTC, wann immer du eines brauchst. Wir verbinden Fahrgäste und Fahrer, damit du dich in Spanien leichter bewegst.","rideTab":"Ich brauche eine Fahrt","driverTab":"Fahrten annehmen","serviceLabel":"Wähle deinen Service","taxiSub":"Taxiservice","vtcSub":"Mietwagen mit Fahrer","pickup":"Abholort","pickupPh":"Wo sollen wir dich abholen?","pickupProvince":"Provinz der Abholung","pickupProvincePh":"z. B. Madrid, Alicante, Valencia","destination":"Ziel","destinationPh":"Wohin möchtest du?","search":"Fahrzeug suchen","fillFields":"Bitte gib Abholort und Ziel ein.","pickupGpsRequired":"Wähle die Provinz und bestätige den Abholpunkt per GPS, bevor du ein Fahrzeug anforderst.","ratingRequired":"Bitte bewerte deine letzte Fahrt (1 bis 5 Sterne), bevor du eine neue anforderst.","ready":"Anfrage gesendet. Wir suchen ein verfügbares Fahrzeug.","loginRequired":"Melde dich an, um eine Fahrt anzufordern.","sending":"Anfrage wird gesendet…","requestError":"Deine Anfrage konnte nicht gesendet werden. Bitte versuche es erneut.","login":"Anmelden","myTrips":"Meine Fahrten","driverTitle":"Fahre mit TAXIYA","driverText":"Registriere dein Fahrzeug, lege deine Verfügbarkeit fest und erhalte Fahrtanfragen. Taxi- und VTC-Lizenzen werden gesondert geprüft.","driverCta":"Mehr erfahren","driverNote":"Erstelle hier dein Fahrerkonto und registriere dein Fahrzeug.","benefits":["Taxi & VTC","Geprüfte Fahrer","50 Provinzen + Ceuta und Melilla"],"mapLabel":"TAXIYA · Spanien","mapTitle":"Deine Mobilität, vernetzt","mapSub":"Eine Plattform. Zwei Services.","mapChoose":"Wähle, wie du reisen möchtest.","steps":["ANFRAGEN","WÄHLEN","FAHREN"],"twoServices":"Zwei Services","sectionEyebrow":"Einfach von Anfang an","sectionTitle":"So funktioniert TAXIYA","stepsTitle":["Ziel eingeben","Fahrzeug finden","Fahrt genießen"],"stepsText":["Sag uns, wo du bist und wohin du möchtest.","Wir verbinden deine Anfrage mit verfügbaren Angeboten.","Fahre mit geprüften Fahrern und Fahrzeugen."],"footer":"Vernetzte Mobilität in 50 Provinzen + Ceuta und Melilla.","footerTag":"Taxi & VTC · Fahrerprüfung","rights":"Alle Rechte vorbehalten.","noticeDriver":"Du kannst hier jetzt dein Fahrerkonto erstellen und dein Fahrzeug registrieren."}, it: {"navHow":"Come funziona","navDrivers":"Autisti","switchDriver":"Accetta corse","switchPassenger":"Sono un passeggero","eyebrow":"Mobilità intelligente in Spagna","heroA":"Il tuo viaggio.","heroB":"A modo tuo.","intro":"Trova un taxi o un NCC quando ti serve. Colleghiamo passeggeri e autisti per muoversi in Spagna più facilmente.","rideTab":"Mi serve una corsa","driverTab":"Accetta corse","serviceLabel":"Scegli il servizio","taxiSub":"Servizio taxi","vtcSub":"Noleggio con conducente","pickup":"Punto di partenza","pickupPh":"Dove ti veniamo a prendere?","pickupProvince":"Provincia di partenza","pickupProvincePh":"es. Madrid, Alicante, Valencia","destination":"Destinazione","destinationPh":"Dove vuoi andare?","search":"Cerca un veicolo","fillFields":"Inserisci il punto di partenza e la destinazione.","pickupGpsRequired":"Seleziona la provincia e conferma il punto di partenza con il GPS prima di richiedere un veicolo.","ratingRequired":"Valuta la corsa precedente (da 1 a 5 stelle) prima di richiederne una nuova.","ready":"Richiesta inviata. Stiamo cercando un veicolo disponibile.","loginRequired":"Accedi per richiedere una corsa.","sending":"Invio della richiesta…","requestError":"Impossibile inviare la richiesta. Riprova.","login":"Accedi","myTrips":"Le mie corse","driverTitle":"Guida con TAXIYA","driverText":"Registra il tuo veicolo, imposta la disponibilità e ricevi richieste di corsa. Le licenze taxi e VTC vengono verificate separatamente.","driverCta":"Voglio saperne di più","driverNote":"Crea qui il tuo account autista e registra il veicolo.","benefits":["Taxi & VTC","Autisti verificati","50 province + Ceuta e Melilla"],"mapLabel":"TAXIYA · Spagna","mapTitle":"La tua mobilità, connessa","mapSub":"Una piattaforma. Due servizi.","mapChoose":"Scegli come vuoi viaggiare.","steps":["RICHIEDI","SCEGLI","VIAGGIA"],"twoServices":"Due servizi","sectionEyebrow":"Semplice fin dall'inizio","sectionTitle":"Come funziona TAXIYA","stepsTitle":["Inserisci la destinazione","Trova il veicolo","Goditi il viaggio"],"stepsText":["Dicci dove sei e dove vuoi andare.","Abbiniamo la tua richiesta alle opzioni disponibili.","Viaggia con autisti e veicoli verificati."],"footer":"Mobilità connessa in 50 province + Ceuta e Melilla.","footerTag":"Taxi & VTC · Verifica autisti","rights":"Tutti i diritti riservati.","noticeDriver":"Ora puoi creare qui il tuo account autista e registrare il veicolo."}, zh: {"navHow":"使用方法","navDrivers":"司机","switchDriver":"接单","switchPassenger":"我是乘客","eyebrow":"西班牙智能出行","heroA":"你的旅程，","heroB":"随你而行。","intro":"随时叫出租车或网约车（VTC）。我们连接乘客与司机，让你在西班牙出行更方便。","rideTab":"我要叫车","driverTab":"接单","serviceLabel":"选择服务","taxiSub":"出租车服务","vtcSub":"带司机租车（VTC）","pickup":"上车地点","pickupPh":"我们去哪里接你？","pickupProvince":"上车省份","pickupProvincePh":"例如 Madrid、Alicante、Valencia","destination":"目的地","destinationPh":"你要去哪里？","search":"寻找车辆","fillFields":"请输入上车地点和目的地。","pickupGpsRequired":"叫车前请选择省份并用 GPS 确认上车点。","ratingRequired":"叫新车前请先为上一次行程评分（1 至 5 星）。","ready":"请求已发送，正在寻找可用车辆。","loginRequired":"请登录后叫车。","sending":"正在发送请求…","requestError":"请求发送失败，请重试。","login":"登录","myTrips":"我的行程","driverTitle":"加入 TAXIYA 当司机","driverText":"登记车辆、设置接单状态即可接收订单。出租车和 VTC 许可证将单独审核。","driverCta":"了解更多","driverNote":"在这里创建司机账户并登记车辆。","benefits":["出租车 & VTC","认证司机","50 个省 + 休达和梅利利亚"],"mapLabel":"TAXIYA · 西班牙","mapTitle":"出行，一网相连","mapSub":"一个平台，两种服务。","mapChoose":"选择你的出行方式。","steps":["叫车","选择","出发"],"twoServices":"两种服务","sectionEyebrow":"从一开始就很简单","sectionTitle":"TAXIYA 如何运作","stepsTitle":["输入目的地","找到车辆","享受旅程"],"stepsText":["告诉我们你在哪里、要去哪里。","我们为你的请求匹配可用车辆。","乘坐经过认证的司机和车辆出行。"],"footer":"覆盖 50 个省 + 休达和梅利利亚的互联出行。","footerTag":"出租车 & VTC · 司机认证","rights":"版权所有。","noticeDriver":"你现在可以在这里创建司机账户并登记车辆。"},
} as const;

export default function Home() {
  const router = useRouter();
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
    const session = await getTaxiyaSession();
    if (!session) { setNotice(t.loginRequired); return; }
    let coords = pickupCoordinates;
    if (!coords && navigator.geolocation) {
      setLocationBusy(true);
      coords = await new Promise<{ latitude: number; longitude: number } | null>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 },
        );
      });
      if (!coords && pickupProvince) {
        // GPS refused or unavailable (common on laptops): find the typed address on the map instead.
        const query = new URLSearchParams({ format: "jsonv2", limit: "1", countrycodes: "es", q: pickup.trim() + ", " + pickupProvince + ", España" });
        const found = await fetch("https://nominatim.openstreetmap.org/search?" + query.toString(), { headers: { "Accept-Language": "es" } })
          .then((r) => r.ok ? r.json() as Promise<Array<{ lat: string; lon: string }>> : []).catch(() => []);
        if (found[0]) coords = { latitude: Number(found[0].lat), longitude: Number(found[0].lon) };
      }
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
            pickup_latitude: coords.latitude,
            pickup_longitude: coords.longitude,
            payment_method: payMethod,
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

  const L = (v: Record<Language, string>) => pick(language, v);
  const navItems: [string, string, boolean, React.ReactNode][] = [
    ["#", L({ es: "Inicio", en: "Home", ru: "Главная", fr: "Accueil", de: "Start", it: "Home", zh: "首页" }), true, <svg key="h" width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3 2 11h3v9h5v-6h4v6h5v-9h3z" /></svg>],
    ["/trips", t.myTrips, false, <svg key="t" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>],
    ["/driver", L({ es: "Conductor", en: "Driver", ru: "Водитель", fr: "Chauffeur", de: "Fahrer", it: "Autista", zh: "司机" }), false, <svg key="d" width="28" height="26" viewBox="0 0 48 30" fill="currentColor" aria-hidden="true"><path d="M9 12l5-7a4 4 0 0 1 3-1.5h14a4 4 0 0 1 3 1.5l5 7h2a4 4 0 0 1 4 4v6a2 2 0 0 1-2 2h-2a5 5 0 0 1-10 0H17a5 5 0 0 1-10 0H5a2 2 0 0 1-2-2v-6a4 4 0 0 1 4-4zm5 0h20l-4-5H18z" /></svg>],
    ["/account", L({ es: "Perfil", en: "Profile", ru: "Профиль", fr: "Profil", de: "Profil", it: "Profilo", zh: "我的" }), false, <svg key="p" width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4.5" /><path d="M3.5 21c1.4-4.6 4.8-7 8.5-7s7.1 2.4 8.5 7z" /></svg>],
  ];
  const serviceRows: [Service, React.ReactNode, string, string][] = [
    ["taxi", <TaxiIcon key="taxi" />, "Taxi", t.taxiSub],
    ["vtc", <VtcIcon key="vtc" />, "VTC", t.vtcSub],
  ];

  return (
    <main className="relative isolate min-h-screen pb-24 text-[#1d1d1d] lg:pb-0">
      <div aria-hidden="true" className="fixed inset-0 -z-20 bg-[url('/hero-benidorm.jpg')] bg-cover bg-center" />
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.05)_0%,rgba(0,0,0,0.25)_55%,rgba(0,0,0,0.6)_100%)]" />

      <header className="sticky top-0 z-[1000] drop-shadow-[0_4px_8px_rgba(0,0,0,0.25)]">
        <div className="bg-[#FFCC00]">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 pb-1 pt-3 sm:px-8">
            <a href="#" className="flex items-center gap-2.5" aria-label="TAXIYA">
              <TaxiyaPin size={46} />
              <span className="flex flex-col leading-none">
                <span className="text-[34px] font-black italic leading-none tracking-tight text-[#E2001A] [text-shadow:0_2px_0_rgba(0,0,0,0.12)]">TAXIYA</span>
                <span className="mt-0.5 text-[13px] font-bold text-[#1d1d1d]">{L({ es: "Tu taxi en España", en: "Your taxi in Spain", ru: "Твоё такси в Испании", fr: "Votre taxi en Espagne", de: "Dein Taxi in Spanien", it: "Il tuo taxi in Spagna", zh: "你在西班牙的出租车" })}</span>
              </span>
            </a>
            <div className="flex items-center gap-2">
              <label className="relative flex h-11 items-center gap-1.5 rounded-full bg-white pl-3 pr-2 text-[#E2001A] shadow-sm" htmlFor="lang">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" /></svg>
                <span className="sr-only">Language / Idioma / Язык</span>
                <select id="lang" value={language} onChange={(e) => { setLanguage(e.target.value as Language); setNotice(""); }} className="appearance-none bg-transparent pr-5 text-sm font-extrabold text-[#E2001A] outline-none">
                  {TAXIYA_LANGUAGES.map((code) => <option key={code} value={code}>{{ es: "Español", en: "English", ru: "Русский", fr: "Français", de: "Deutsch", it: "Italiano", zh: "中文" }[code]}</option>)}
                </select>
                <span aria-hidden="true" className="pointer-events-none absolute right-3 text-xs">▼</span>
              </label>
              <a href="/driver" className="hidden rounded-full bg-[#1d1d1d] px-4 py-2.5 text-sm font-extrabold text-[#FFCC00] lg:inline-block">{L({ es: "Soy conductor", en: "I'm a driver", ru: "Я водитель", fr: "Je suis chauffeur", de: "Ich bin Fahrer", it: "Sono autista", zh: "我是司机" })}</a>
            </div>
          </div>
        </div>
        <svg aria-hidden="true" viewBox="0 0 1440 40" preserveAspectRatio="none" className="block h-5 w-full sm:h-7">
          <path d="M0 0H1440V14C1100 44 760 4 420 22 260 31 110 28 0 20Z" fill="#E2001A" />
          <path d="M0 0H1440V6C1100 34 760 -4 420 14 260 23 110 20 0 12Z" fill="#FFCC00" />
        </svg>
      </header>

      <div className="mx-auto max-w-6xl lg:grid lg:grid-cols-[1fr_470px] lg:gap-12 lg:px-8 lg:py-10">
        <section className="hidden self-center text-white lg:block">
          <p className="inline-flex items-center gap-2 rounded-full bg-[#FFCC00] px-4 py-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#E2001A]"><span className="h-2 w-2 rounded-full bg-[#E2001A]" />{t.eyebrow}</p>
          <h1 className="mt-6 text-7xl font-black italic leading-[0.9] tracking-tight drop-shadow-[0_6px_14px_rgba(0,0,0,0.55)]"><span className="text-[#E2001A] [-webkit-text-stroke:3px_#fff] [paint-order:stroke_fill]">TAXI</span><span className="text-[#FFCC00] [-webkit-text-stroke:3px_#fff] [paint-order:stroke_fill]">YA</span></h1>
          <p className="mt-5 max-w-lg rounded-2xl border-l-[6px] border-[#E2001A] bg-[#FFCC00] px-5 py-4 text-xl font-bold leading-8 text-[#B8000F] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)]">{t.intro}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            {t.benefits.map((benefit) => <span key={benefit} className="rounded-full bg-[#E2001A] px-4 py-2 text-sm font-extrabold text-white shadow"><span className="text-[#FFCC00]">✓</span> {benefit}</span>)}
          </div>
        </section>

        <div className="overflow-hidden bg-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] lg:rounded-[2rem]">
          <div className="relative -mt-2 h-[44vh] min-h-[300px] lg:mt-0 lg:h-[340px]">
            <SpainMap variant="hero" vehicles={nearbyVehicles} pickup={pickupCoordinates} language={language} />
          </div>
          <form onSubmit={requestRide} className="relative z-[600] -mt-7 rounded-t-[2rem] bg-white px-4 pb-6 pt-5 shadow-[0_-10px_25px_-12px_rgba(0,0,0,0.35)] sm:px-6">
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-[#ddd]" aria-hidden="true" />
            <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl bg-[#F3F3F5] p-1.5">
              <span className="flex items-center justify-center gap-2 rounded-xl bg-[#E2001A] px-3 py-3 text-center text-[15px] font-extrabold text-white shadow">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="7" r="4" /><path d="M4 21c1.5-4.5 4.5-7 8-7s6.5 2.5 8 7z" /></svg>
                {L({ es: "Soy pasajero", en: "I'm a passenger", ru: "Я пассажир", fr: "Je suis passager", de: "Ich bin Fahrgast", it: "Sono passeggero", zh: "我是乘客" })}
              </span>
              <Link href="/driver" className="flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-center text-[15px] font-extrabold text-[#1d1d1d] hover:bg-white">
                <svg width="24" height="18" viewBox="0 0 48 30" fill="currentColor" aria-hidden="true"><path d="M9 12l5-7a4 4 0 0 1 3-1.5h14a4 4 0 0 1 3 1.5l5 7h2a4 4 0 0 1 4 4v6a2 2 0 0 1-2 2h-2a5 5 0 0 1-10 0H17a5 5 0 0 1-10 0H5a2 2 0 0 1-2-2v-6a4 4 0 0 1 4-4zm5 0h20l-4-5H18z" /></svg>
                {L({ es: "Soy conductor", en: "I'm a driver", ru: "Я водитель", fr: "Je suis chauffeur", de: "Ich bin Fahrer", it: "Sono autista", zh: "我是司机" })}
              </Link>
            </div>
            <div className="divide-y divide-[#eee] rounded-2xl border border-[#eee] bg-white shadow-sm">
              <div className="flex items-center gap-3 px-4 py-2.5">
                <svg width="24" height="30" viewBox="0 0 48 60" aria-hidden="true" className="shrink-0"><path d="M24 2C12 2 3 11 3 23c0 15 21 34 21 34s21-19 21-34C45 11 36 2 24 2z" fill="#E2001A" /><circle cx="24" cy="22" r="8" fill="#fff" /></svg>
                <label htmlFor="pickup" className="sr-only">{t.pickup}</label>
                <input id="pickup" required maxLength={300} autoComplete="street-address" value={pickup} onChange={(e) => { setPickup(e.target.value); setPickupCoordinates(null); setNearbyVehicles([]); setNotice(""); }} placeholder={L({ es: "Tu ubicación actual", en: "Your current location", ru: "Где вы сейчас", fr: "Votre position actuelle", de: "Dein aktueller Standort", it: "La tua posizione", zh: "你的当前位置" })} className="min-w-0 flex-1 bg-transparent py-2 text-[17px] font-semibold outline-none placeholder:text-[#333]" />
                <button type="button" onClick={capturePickupLocation} disabled={locationBusy} aria-label="GPS" className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${pickupCoordinates ? "bg-[#16a34a] text-white" : "bg-[#FFF3C4] text-[#E2001A]"} disabled:opacity-50`}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2.5" fill="currentColor" /><path d="M12 1v4M12 19v4M1 12h4M19 12h4" /></svg>
                </button>
              </div>
              <div className="flex items-center gap-3 px-4 py-2.5">
                <svg width="24" height="26" viewBox="0 0 24 26" aria-hidden="true" className="shrink-0"><path d="M3 1v24" stroke="#1d1d1d" strokeWidth="2.5" /><path d="M4 2h18v13H4z" fill="#fff" stroke="#1d1d1d" strokeWidth="1.5" /><path d="M4 2h4.5v4.3H4zm9 0h4.5v4.3H13zm-4.5 4.3H13v4.3H8.5zm9 0H22v4.3h-4.5zM4 10.6h4.5V15H4zm9 0h4.5V15H13z" fill="#1d1d1d" /></svg>
                <label htmlFor="destination" className="sr-only">{t.destination}</label>
                <input id="destination" required maxLength={300} value={destination} onChange={(e) => { setDestination(e.target.value); setNotice(""); }} placeholder={L({ es: "¿A dónde vas?", en: "Where to?", ru: "Куда едем?", fr: "Où allez-vous ?", de: "Wohin?", it: "Dove vai?", zh: "去哪里？" })} className="min-w-0 flex-1 bg-transparent py-2 text-[17px] font-semibold outline-none placeholder:text-[#333]" />
                <span aria-hidden="true" className="text-2xl text-[#999]">›</span>
              </div>
              <div className="flex items-center gap-3 px-4 py-1.5">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#E2001A" strokeWidth="2.2" aria-hidden="true" className="shrink-0"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z" /><path d="M9 3v15M15 6v15" /></svg>
                <label htmlFor="pickupProvince" className="sr-only">{t.pickupProvince}</label>
                <select id="pickupProvince" required value={pickupProvince} onChange={(e) => { setPickupProvince(e.target.value); setPickupCoordinates(null); setNearbyVehicles([]); setNotice(""); }} className="min-w-0 flex-1 bg-transparent py-2 text-[15px] font-semibold text-[#444] outline-none"><option value="">{t.pickupProvince}</option>{spanishProvinces.map((province) => <option key={province} value={province}>{province}</option>)}</select>
              </div>
            </div>

            <div className="mt-4 grid gap-2.5" role="radiogroup" aria-label={t.serviceLabel}>
              {serviceRows.map(([value, icon, title, sub]) => (
                <button key={value} type="button" role="radio" aria-checked={service === value} onClick={() => { setService(value); setNotice(""); }} className={`flex items-center gap-4 rounded-2xl px-4 py-3 text-left transition ${service === value ? "bg-[#FFCC00] shadow-[0_6px_16px_-8px_rgba(0,0,0,0.5)]" : "bg-[#F3F3F5] hover:bg-[#ECECEF]"}`}>
                  <span className="shrink-0">{icon}</span>
                  <span className="flex-1"><span className="block text-xl font-extrabold leading-tight">{title}</span><span className="block text-sm text-[#444]">{sub}</span></span>
                  {service === value
                    ? <span className="grid h-8 w-8 place-items-center rounded-full bg-[#E2001A] text-white"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg></span>
                    : <span className="h-8 w-8 rounded-full border-2 border-[#555]" aria-hidden="true" />}
                </button>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={L({ es: "Pago al conductor en el coche", en: "Pay the driver in the car", ru: "Оплата водителю в машине", fr: "Paiement au chauffeur", de: "Bezahlung beim Fahrer im Auto", it: "Paghi l'autista in auto", zh: "在车上付款给司机" })}>
              {([["in_car_card", <CardIcon key="card" />, L({ es: "Tarjeta", en: "Card", ru: "Картой", fr: "Carte", de: "Karte", it: "Carta", zh: "刷卡" })], ["in_car_cash", <CashIcon key="cash" />, L({ es: "Efectivo", en: "Cash", ru: "Наличными", fr: "Espèces", de: "Bar", it: "Contanti", zh: "现金" })]] as const).map(([value, icon, label]) => (
                <button key={value} type="button" role="radio" aria-checked={payMethod === value} onClick={() => setPayMethod(value)} className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 p-3 text-sm font-extrabold transition ${payMethod === value ? "border-[#1d1d1d] bg-[#1d1d1d] text-white" : "border-[#e5e5e5] bg-white text-[#1d1d1d]"}`}>
                  {icon}{label}
                </button>
              ))}
            </div>

            <button type="submit" disabled={busy} className="mt-5 flex w-full items-center justify-center gap-3 rounded-full bg-[#E2001A] px-5 py-[18px] text-xl font-extrabold text-white shadow-[0_10px_24px_-8px_rgba(226,0,26,0.7)] transition hover:bg-[#B8000F] active:scale-[0.99] disabled:cursor-wait disabled:opacity-60">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 2v20h2v-8h12l-3-4 3-4H6V2z" /></svg>
              {busy ? t.sending : service === "taxi" ? L({ es: "Pedir Taxi", en: "Request Taxi", ru: "Заказать такси", fr: "Commander un taxi", de: "Taxi bestellen", it: "Chiama taxi", zh: "叫出租车" }) : L({ es: "Pedir VTC", en: "Request VTC", ru: "Заказать VTC", fr: "Commander un VTC", de: "VTC bestellen", it: "Prenota VTC", zh: "预约 VTC" })}
            </button>
            {notice && <p ref={noticeRef} role="status" className="mt-4 rounded-xl border-2 border-[#E2001A] bg-[#FFF3C4] p-3 text-[15px] font-bold leading-6 text-[#7a0010]">{notice}</p>}
            <p className="mt-4 text-center text-sm font-bold text-[#666]"><a href="/login" className="text-[#E2001A]">{t.login}</a> · <a href="/register" className="text-[#E2001A]">{L({ es: "Crear cuenta", en: "Create account", ru: "Создать аккаунт", fr: "Créer un compte", de: "Konto erstellen", it: "Crea account", zh: "创建账户" })}</a></p>
          </form>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-8"><div className="max-w-xl rounded-3xl border-l-[6px] border-[#E2001A] bg-[#FFCC00] p-2 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)]"><InstallAppButton language={language} /></div></div>

      <section id="como-funciona" className="px-4 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-6xl">
          <p className="inline-flex items-center gap-2 rounded-full bg-[#FFCC00] px-4 py-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#E2001A]"><span className="h-2 w-2 rounded-full bg-[#E2001A]" />{t.sectionEyebrow}</p>
          <h2 className="mt-3 inline-block rounded-2xl bg-[#E2001A] px-5 py-3 text-3xl font-black tracking-tight text-white shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] sm:text-4xl">{t.sectionTitle}</h2>
          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {t.stepsTitle.map((title, index) => (
              <article key={title} className="rounded-3xl border-l-[6px] border-[#E2001A] bg-[#FFCC00] p-6 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)]">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-[#E2001A] text-lg font-black text-white">{index + 1}</span>
                <h3 className="mt-4 text-xl font-extrabold text-[#B8000F]">{title}</h3>
                <p className="mt-1.5 text-base font-semibold leading-7 text-[#1d1d1d]">{t.stepsText[index]}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <DownloadQr language={language} />

      <footer id="conductores" className="bg-[#E2001A] px-5 py-10 text-white sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div><p className="text-2xl font-black italic">TAXI<span className="text-[#FFCC00]">YA</span></p><p className="mt-1 text-sm text-white/85">{t.footer}</p></div>
          <p className="text-sm text-white/85">{t.footerTag}</p>
          <p className="text-xs text-white/70">© 2026 TAXIYA. {t.rights}</p>
        </div>
      </footer>

      <nav aria-label="TAXIYA" className="fixed inset-x-0 bottom-0 z-[1000] border-t border-[#eee] bg-white/97 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_20px_rgba(0,0,0,0.12)] backdrop-blur lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {navItems.map(([href, label, active, icon]) => (
            <a key={href} href={href} aria-current={active ? "page" : undefined} className={`relative flex flex-col items-center gap-0.5 py-2.5 text-[12px] font-bold ${active ? "text-[#E2001A]" : "text-[#444]"}`}>
              {icon}{label}
              {active && <span className="absolute bottom-1 h-1 w-8 rounded-full bg-[#E2001A]" />}
            </a>
          ))}
        </div>
      </nav>
    </main>
  );
}

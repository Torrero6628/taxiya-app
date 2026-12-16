"use client";

import { getTaxiyaSession } from "@/lib/taxiya-session";
import { launchProvinces as spanishProvinces } from "@/lib/spanish-coverage";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import SpainMap, { type NearbyVehicleMarker } from "./components/SpainMap";
import InstallAppButton from "./components/InstallAppButton";
import DownloadQr from "./components/DownloadQr";
import SavedPlaces from "./components/SavedPlaces";
import { useTaxiyaLanguage } from "@/lib/use-taxiya-language";

type Service = "taxi" | "vtc";
type VehicleCategory = "standard" | "estate" | "minivan" | "premium" | "wheelchair_accessible";
type VtcQuotePreview = { token: string; amountCents: number; baseAmountCents: number; categorySurchargeCents: number; extrasFareCents: number; extrasBreakdown: Record<string, number>; distanceMeters: number; durationSeconds: number; routePoints: [number, number][]; expiresAt: number };
type Tab = "ride" | "driver";
type Language = "es" | "en" | "ru" | "fr";

const copy = {
  es: {
    navHow: "Cómo funciona", navDrivers: "Conductores", switchDriver: "Aceptar pedido", switchPassenger: "Soy pasajero",
    eyebrow: "Movilidad inteligente en España", heroA: "Tu camino.", heroB: "A tu manera.",
    intro: "Encuentra un taxi o un VTC cuando lo necesites. Conectamos pasajeros y conductores para que moverse por España sea más sencillo.",
    rideTab: "Necesito un viaje", driverTab: "Aceptar pedido", serviceLabel: "Selecciona el servicio",
    taxiSub: "Servicio de taxi", vtcSub: "Vehículo con conductor", pickup: "Punto de recogida", pickupPh: "¿Dónde te recogemos?", pickupProvince: "Provincia de recogida", pickupProvincePh: "Ej. Madrid, Alicante, Valencia",
    destination: "Destino", destinationPh: "¿A dónde vamos?", search: "Buscar vehículo",
    fillFields: "Completa el punto de recogida y el destino.", pickupGpsRequired: "Indica la provincia y confirma el punto de recogida con GPS antes de solicitar el vehículo.",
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
    specialRequirements: "Otros detalles importantes", specialRequirementsPh: "Carrito de bebé, silla de ruedas, bicicleta, esquís, tabla de surf u otra necesidad…",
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
    specialRequirements: "Other important details", specialRequirementsPh: "Baby stroller, wheelchair, bicycle, skis, surfboard or another requirement…",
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
    specialRequirements: "Другие важные детали", specialRequirementsPh: "Детская коляска, инвалидная коляска, велосипед, лыжи, доска для сёрфинга или другое…",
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
    specialRequirements: "Autres détails importants", specialRequirementsPh: "Poussette, fauteuil roulant, vélo, skis, planche de surf ou autre besoin…",
    noticeDriver: "Vous pouvez dès maintenant créer votre compte chauffeur et enregistrer votre véhicule ici.",
  },
} as const;

function pickupTimeZoneForProvince(province: string) {
  return province === "Las Palmas" || province === "Santa Cruz de Tenerife" ? "Atlantic/Canary" : "Europe/Madrid";
}

function formatDateTimeForZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value || "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

function localDateTimeToIso(value: string, timeZone: string) {
  const [datePart, timePart] = value.split("T");
  const [year, month, day] = (datePart || "").split("-").map(Number);
  const [hour, minute] = (timePart || "").split(":").map(Number);
  if (![year, month, day, hour, minute].every(Number.isFinite)) return null;
  const targetUtc = Date.UTC(year, month - 1, day, hour, minute);
  let timestamp = targetUtc;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date(timestamp));
    const part = (type: string) => Number(parts.find((entry) => entry.type === type)?.value);
    const representedUtc = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"));
    timestamp += targetUtc - representedUtc;
  }
  const result = new Date(timestamp);
  return formatDateTimeForZone(result, timeZone) === value ? result.toISOString() : null;
}

function decodeRoutePolyline(encoded: string): [number, number][] {
  const points: [number, number][] = [];
  let index = 0, latitude = 0, longitude = 0;
  while (index < encoded.length) {
    let result = 0, shift = 0, byte: number;
    do { byte = encoded.charCodeAt(index++) - 63; result |= (byte & 0x1f) << shift; shift += 5; } while (byte >= 0x20 && index < encoded.length);
    latitude += (result & 1) ? ~(result >> 1) : (result >> 1);
    result = 0; shift = 0;
    do { byte = encoded.charCodeAt(index++) - 63; result |= (byte & 0x1f) << shift; shift += 5; } while (byte >= 0x20 && index < encoded.length);
    longitude += (result & 1) ? ~(result >> 1) : (result >> 1);
    points.push([latitude / 1e5, longitude / 1e5]);
  }
  return points;
}

export default function Home() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("ride");
  const [service, setService] = useState<Service>("taxi");
  const [language, setLanguage] = useTaxiyaLanguage();
  const [pickup, setPickup] = useState("");
  const [pickupProvince, setPickupProvince] = useState("");
  const [destination, setDestination] = useState("");
  const [pickupTiming, setPickupTiming] = useState<"asap" | "scheduled">("asap");
  const [scheduledPickupAt, setScheduledPickupAt] = useState(() => {
    const date = new Date(Date.now() + 60 * 60 * 1000);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [passengerCount, setPassengerCount] = useState(1);
  const [vehicleCategory, setVehicleCategory] = useState<VehicleCategory>("standard");
  const [suitcaseCount, setSuitcaseCount] = useState(0);
  const [handLuggageCount, setHandLuggageCount] = useState(0);
  const [extraLuggageCount, setExtraLuggageCount] = useState(0);
  const [hasPet, setHasPet] = useState(false);
  const [airportMeetGreet, setAirportMeetGreet] = useState(false);
  const [specialRequirements, setSpecialRequirements] = useState("");
  const [childSeatType, setChildSeatType] = useState<"none" | "infant" | "child" | "booster">("none");
  const [pickupCoordinates, setPickupCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [nearbyVehicles, setNearbyVehicles] = useState<NearbyVehicleMarker[]>([]);
  const [locationBusy, setLocationBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [quotePreview, setQuotePreview] = useState<VtcQuotePreview | null>(null);
  const t = copy[language];
  const pickupTimeZone = pickupTimeZoneForProvince(pickupProvince);
  const minimumScheduledPickup = formatDateTimeForZone(new Date(Date.now() + 10 * 60 * 1000), pickupTimeZone);
  const maximumScheduledPickup = formatDateTimeForZone(new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), pickupTimeZone);
  const airportMeetGreetText = language === "ru" ? "Встреча в аэропорту с табличкой" : language === "en" ? "Airport meet and greet with name sign" : language === "fr" ? "Accueil à l’aéroport avec pancarte nominative" : "Recepción en aeropuerto con cartel con el nombre";
  const bookingSpecialRequirements = [specialRequirements.trim(), airportMeetGreet ? airportMeetGreetText : ""].filter(Boolean).join("; ");
  const extraFeeLabels: Record<string, string> = {
    pet: language === "ru" ? "Животное" : language === "en" ? "Pet" : language === "fr" ? "Animal" : "Mascota",
    child_seat_infant: language === "ru" ? "Кресло для младенца" : language === "en" ? "Infant seat" : language === "fr" ? "Siège bébé" : "Silla para bebé",
    child_seat_child: language === "ru" ? "Детское кресло" : language === "en" ? "Child seat" : language === "fr" ? "Siège enfant" : "Silla infantil",
    child_seat_booster: language === "ru" ? "Бустер" : language === "en" ? "Booster" : language === "fr" ? "Rehausseur" : "Elevador",
    oversized_luggage: language === "ru" ? "Негабаритный багаж" : language === "en" ? "Oversized luggage" : language === "fr" ? "Bagages volumineux" : "Equipaje especial",
    airport_meet_greet: airportMeetGreetText,
  };

  useEffect(() => {
    if (pickupTiming === "scheduled") {
      setScheduledPickupAt(formatDateTimeForZone(new Date(Date.now() + 60 * 60 * 1000), pickupTimeZone));
    }
  }, [pickupTimeZone, pickupTiming]);

  useEffect(() => {
    if (!pickupCoordinates || !pickupProvince) return;
    const controller = new AbortController();
    let loadingNearby = false;
    const loadNearby = async () => {
      if (loadingNearby || controller.signal.aborted) return;
      loadingNearby = true;
      try {
        const scheduledPickupIso = pickupTiming === "scheduled" ? localDateTimeToIso(scheduledPickupAt, pickupTimeZone) : null;
    if (pickupTiming === "scheduled" && (!scheduledPickupIso || Date.parse(scheduledPickupIso) < Date.now() + 10 * 60 * 1000 || Date.parse(scheduledPickupIso) > Date.now() + 90 * 24 * 60 * 60 * 1000)) {
      setNotice(language === "ru" ? "Выбери корректные дату и время подачи: не раньше чем через 10 минут и не позднее 90 дней. Учитывается часовой пояс провинции." : language === "en" ? "Choose a valid pickup time between 10 minutes and 90 days from now, using the pickup province time zone." : language === "fr" ? "Choisissez une heure valide entre 10 minutes et 90 jours, selon le fuseau horaire de la province." : "Elige una hora válida entre 10 minutos y 90 días, según la zona horaria de la provincia.");
      return;
    }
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
      setNotice(language === "ru" ? "Геолокация не поддерживается этим браузером." : language === "fr" ? "La géolocalisation n’est pas prise en charge." : language === "en" ? "Geolocation is not supported by this browser." : "Este navegador no admite la geolocalización.");
      return;
    }
    setLocationBusy(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setPickupCoordinates({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        setQuotePreview(null);
        setNearbyVehicles([]);
        setLocationBusy(false);
        setNotice(language === "ru" ? "Координаты подачи получены. Проверь, что адрес указан правильно." : language === "fr" ? "Position obtenue. Vérifiez que l’adresse de prise en charge est correcte." : language === "en" ? "Pickup coordinates captured. Make sure the pickup address is correct." : "Ubicación obtenida. Comprueba que la dirección de recogida sea correcta.");
      },
      () => {
        setLocationBusy(false);
        setNotice(language === "ru" ? "Не удалось получить геопозицию. Разреши доступ к местоположению и попробуй снова." : language === "fr" ? "Position indisponible. Autorisez l’accès à la localisation et réessayez." : language === "en" ? "Could not get your location. Allow location access and try again." : "No se pudo obtener tu ubicación. Permite el acceso a la ubicación e inténtalo de nuevo.");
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
            scheduled_pickup_at: scheduledPickupIso,
            passenger_count: passengerCount,
            vehicle_category: vehicleCategory,
            suitcase_count: suitcaseCount,
            hand_luggage_count: handLuggageCount,
            extra_luggage_count: extraLuggageCount,
            has_pet: hasPet,
            child_seat_type: childSeatType,
            special_requirements: bookingSpecialRequirements,
            airport_meet_greet: airportMeetGreet,
          }),
        });
        const quote = await quoteResponse.json().catch(() => ({})) as {
          quote_token?: string;
          amount_cents?: number;
          base_amount_cents?: number;
          category_surcharge_cents?: number;
          extras_fare_cents?: number;
          extras_breakdown?: Record<string, number>;
          distance_meters?: number;
          encoded_polyline?: string;
          duration_seconds?: number;
          error?: string;
        };
        if (!quoteResponse.ok || !quote.quote_token || typeof quote.amount_cents !== "number") {
          throw new Error(quote.error || t.requestError);
        }
        setQuotePreview({ token: quote.quote_token, amountCents: quote.amount_cents, baseAmountCents: quote.base_amount_cents ?? quote.amount_cents, categorySurchargeCents: quote.category_surcharge_cents ?? 0, extrasFareCents: quote.extras_fare_cents ?? 0, extrasBreakdown: quote.extras_breakdown ?? {}, distanceMeters: quote.distance_meters || 0, durationSeconds: quote.duration_seconds || 0, routePoints: quote.encoded_polyline ? decodeRoutePolyline(quote.encoded_polyline) : [], expiresAt: Date.now() + 300000 });
        setNotice(language === "ru" ? "Маршрут рассчитан. Проверь стоимость и подтверди заказ." : language === "en" ? "Route calculated. Review the price and confirm your booking." : language === "fr" ? "Itinéraire calculé. Vérifiez le prix et confirmez." : "Ruta calculada. Revisa el precio y confirma el servicio.");
        return;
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
            scheduled_pickup_at: scheduledPickupIso,
            passenger_count: passengerCount,
            vehicle_category: vehicleCategory,
            suitcase_count: suitcaseCount,
            hand_luggage_count: handLuggageCount,
            extra_luggage_count: extraLuggageCount,
            has_pet: hasPet,
            child_seat_type: childSeatType,
            special_requirements: specialRequirements.trim(),
            airport_meet_greet: airportMeetGreet,
          }),
        });
      }
      if (!response.ok) {
        const result = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(result.error || t.requestError);
      }
      const created = await response.json().catch(() => ({})) as { trip_id?: string };
      if (!created.trip_id) throw new Error(t.requestError);
      sessionStorage.removeItem("taxiya_taxi_request_id");
      setNotice(t.ready);
      setPickup(""); setDestination(""); setPickupCoordinates(null); setNearbyVehicles([]); setSpecialRequirements(""); setAirportMeetGreet(false);
      router.push("/trips");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t.requestError);
    } finally { setBusy(false); }
  }

  async function confirmVtcQuote() {
    if (!quotePreview || busy) return;
    if (Date.now() >= quotePreview.expiresAt) {
      setQuotePreview(null);
      setNotice(language === "ru" ? "Расчёт устарел. Рассчитай маршрут заново." : language === "en" ? "The quote expired. Calculate the route again." : language === "fr" ? "Le devis a expiré. Recalculez l’itinéraire." : "El presupuesto ha caducado. Calcula la ruta de nuevo.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/trips/book", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create", quote_token: quotePreview.token }) });
      const result = await response.json().catch(() => ({})) as { trip_id?: string; error?: string };
      if (!response.ok || !result.trip_id) throw new Error(result.error || t.requestError);
      setQuotePreview(null); setNotice(t.ready); setPickup(""); setDestination(""); setPickupCoordinates(null); setNearbyVehicles([]); setSpecialRequirements("");
      router.push("/trips");
    } catch (error) { setNotice(error instanceof Error ? error.message : t.requestError); }
    finally { setBusy(false); }
  }

  return (
    <main className="min-h-screen bg-white text-[#28191A]">
      <div aria-hidden="true" className="h-3 w-full bg-[#AA151B]"><div className="mx-auto h-full w-2/3 bg-[#F1BF00]" /></div>
      <header className="mx-auto flex w-full flex-wrap items-center justify-between gap-4 border-b-[8px] border-[#AA151B] bg-[#F1BF00] px-5 py-5 text-[#AA151B] shadow-sm sm:px-8">
        <a href="#" className="flex items-center gap-3" aria-label="TAXIYA">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#AA151B] text-2xl font-black text-[#F1BF00]">T</span>
          <span className="text-xl font-black tracking-[0.17em]">TAXIYA</span>
        </a>
        <div className="order-3 flex w-full items-center justify-center gap-1 rounded-full border border-[#E8D9D4] bg-white p-1 sm:order-none sm:w-auto">
          {(["es", "en", "ru", "fr"] as const).map((code) => (
            <button key={code} type="button" onClick={() => { setLanguage(code); setNotice(""); }} aria-pressed={language === code} className={`min-w-10 rounded-full px-3 py-2 text-xs font-extrabold uppercase transition ${language === code ? "bg-[#F1BF00] text-[#AA151B]" : "text-[#625B5B] hover:bg-[#F1BF00]"}`}>
              {code}
            </button>
          ))}
        </div>
        <nav className="hidden gap-8 text-sm font-semibold text-[#625B5B] md:flex">
          <a href="#como-funciona" className="hover:text-[#AA151B]">{t.navHow}</a>
          <a href="#conductores" className="hover:text-[#AA151B]">{t.navDrivers}</a>
        </nav>
        <div className="flex items-center gap-2">
          <a href="/account" className="rounded-full border border-[#AA151B] bg-white px-4 py-2.5 text-sm font-bold text-[#AA151B] hover:bg-[#FFF7E0]">
            {language === "ru" ? "Кабинет пассажира" : language === "fr" ? "Espace passager" : language === "en" ? "Passenger account" : "Mi cuenta"}
          </a>
          <a href="/driver" className="rounded-full border border-[#E8D9D4] bg-white px-4 py-2.5 text-sm font-bold hover:border-[#AA151B]">
            {t.switchDriver}
          </a>
        </div>
        <InstallAppButton language={language} />
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-9 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:pb-28 lg:pt-16">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#F1BF00] bg-white px-4 py-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#AA151B]">
            <span className="h-2 w-2 rounded-full bg-[#F1BF00]" /> {t.eyebrow}
          </div>
          <h1 className="max-w-2xl text-5xl font-black leading-[1.04] tracking-[-0.055em] sm:text-6xl lg:text-7xl">
            {t.heroA}<br /><span className="text-[#AA151B] underline decoration-[#F1BF00] decoration-[7px] underline-offset-[8px]">{t.heroB}</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-[#625B5B]">{t.intro}</p>

          <div className="mt-9 max-w-xl rounded-[2rem] border border-[#F2E7E3] bg-white p-5 shadow-[0_24px_70px_-35px_rgba(170,21,27,0.22)] sm:p-7">
            <div className="mb-6 flex rounded-2xl bg-[#F1BF00] p-1.5">
              <button onClick={() => { setTab("ride"); setNotice(""); }} className={`flex-1 rounded-xl px-3 py-3 text-sm font-bold transition ${tab === "ride" ? "bg-[#F1BF00] text-[#AA151B] shadow" : "text-[#625B5B]"}`}>{t.rideTab}</button>
              <a href="/driver" className="flex-1 rounded-xl px-3 py-3 text-center text-sm font-bold text-[#625B5B] transition hover:bg-white hover:text-[#AA151B]">{t.driverTab}</a>
            </div>

            {tab === "ride" ? (
              <form onSubmit={requestRide}>
                <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.13em] text-[#625B5B]">{t.serviceLabel}</p>
                <div className="mb-5 grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => { setService("taxi"); if (vehicleCategory === "premium") setVehicleCategory("standard"); setQuotePreview(null); setNotice(""); }} className={`rounded-2xl border p-4 text-left transition ${service === "taxi" ? "border-[#AA151B] bg-[#F1BF00] ring-1 ring-[#AA151B]" : "border-[#F2E7E3] hover:border-[#F1BF00]"}`}>
                    <span className="text-2xl">🚕</span><span className="mt-2 block font-extrabold">Taxi</span><span className="mt-1 block text-xs text-[#625B5B]">{t.taxiSub}</span>
                  </button>
                  <button type="button" onClick={() => { setService("vtc"); setQuotePreview(null); setNotice(""); }} className={`rounded-2xl border p-4 text-left transition ${service === "vtc" ? "border-[#AA151B] bg-[#F1BF00] ring-1 ring-[#AA151B]" : "border-[#F2E7E3] hover:border-[#F1BF00]"}`}>
                    <span className="text-2xl">🚘</span><span className="mt-2 block font-extrabold">VTC</span><span className="mt-1 block text-xs text-[#625B5B]">{t.vtcSub}</span>
                  </button>
                </div>
                <label htmlFor="pickup" className="mb-2 block text-sm font-bold">{t.pickup}</label>
                <input id="pickup" required maxLength={300} autoComplete="street-address" value={pickup} onChange={(e) => { setPickup(e.target.value); setQuotePreview(null); setPickupCoordinates(null); setNearbyVehicles([]); setNotice(""); }} placeholder={t.pickupPh} className="mb-3 w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3.5 text-sm outline-none focus:border-[#AA151B] focus:ring-4 focus:ring-[#AA151B]/10" />
                <label htmlFor="pickupProvince" className="mb-2 block text-sm font-bold">{t.pickupProvince}</label>
                <select id="pickupProvince" required value={pickupProvince} onChange={(e) => { setPickupProvince(e.target.value); setQuotePreview(null); setPickupCoordinates(null); setNearbyVehicles([]); setNotice(""); }} className="mb-3 w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3.5 text-sm outline-none focus:border-[#AA151B] focus:ring-4 focus:ring-[#AA151B]/10"><option value="">{t.pickupProvincePh}</option>{spanishProvinces.map((province) => <option key={province} value={province}>{province}</option>)}</select>
                <button type="button" onClick={capturePickupLocation} disabled={locationBusy} className="mb-4 rounded-lg border border-[#F1BF00] px-3 py-2 text-xs font-bold text-[#AA151B] disabled:opacity-50">{locationBusy ? (language === "ru" ? "Определяем…" : language === "fr" ? "Localisation…" : language === "en" ? "Locating…" : "Localizando…") : (language === "ru" ? "Уточнить точку подачи по GPS" : language === "fr" ? "Préciser le départ par GPS" : language === "en" ? "Pin pickup with GPS" : "Precisar recogida con GPS")}</button>
                {pickupCoordinates && <p className="mb-4 text-xs text-[#625B5B]">GPS: {pickupCoordinates.latitude.toFixed(5)}, {pickupCoordinates.longitude.toFixed(5)}</p>}
                <label htmlFor="destination" className="mb-2 block text-sm font-bold">{t.destination}</label>
                <input id="destination" required maxLength={300} value={destination} onChange={(e) => { setDestination(e.target.value); setQuotePreview(null); setNotice(""); }} placeholder={t.destinationPh} className="w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3.5 text-sm outline-none focus:border-[#AA151B] focus:ring-4 focus:ring-[#AA151B]/10" />
                <SavedPlaces language={language} pickup={pickup} destination={destination} onPickup={setPickup} onDestination={setDestination} />
                <section className="mt-4 rounded-2xl border border-[#F2E7E3] bg-[#FFFCF5] p-4" aria-labelledby="pickup-time-title">
                  <h3 id="pickup-time-title" className="mb-3 text-sm font-extrabold">{language === "ru" ? "Когда подать автомобиль?" : language === "en" ? "When should the vehicle arrive?" : language === "fr" ? "Quand souhaitez-vous le véhicule ?" : "¿Cuándo necesitas el vehículo?"}</h3>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" aria-pressed={pickupTiming === "asap"} onClick={() => { setPickupTiming("asap"); setQuotePreview(null); }} className={`rounded-xl border px-3 py-3 text-sm font-bold ${pickupTiming === "asap" ? "border-[#AA151B] bg-[#FFF0B8] text-[#AA151B]" : "border-[#E8D9D4] bg-white"}`}>{language === "ru" ? "Как можно скорее" : language === "en" ? "As soon as possible" : language === "fr" ? "Dès que possible" : "Lo antes posible"}</button>
                    <button type="button" aria-pressed={pickupTiming === "scheduled"} onClick={() => { setPickupTiming("scheduled"); setQuotePreview(null); }} className={`rounded-xl border px-3 py-3 text-sm font-bold ${pickupTiming === "scheduled" ? "border-[#AA151B] bg-[#FFF0B8] text-[#AA151B]" : "border-[#E8D9D4] bg-white"}`}>{language === "ru" ? "Запланировать" : language === "en" ? "Schedule" : language === "fr" ? "Programmer" : "Programar"}</button>
                  </div>
                  {pickupTiming === "scheduled" && <div className="mt-3">
                    <label htmlFor="scheduled-pickup-at" className="mb-2 block text-xs font-bold">{language === "ru" ? "Дата и время подачи" : language === "en" ? "Pickup date and time" : language === "fr" ? "Date et heure de prise en charge" : "Fecha y hora de recogida"}</label>
                    <input id="scheduled-pickup-at" type="datetime-local" required min={minimumScheduledPickup} max={maximumScheduledPickup} value={scheduledPickupAt} onChange={e => { setScheduledPickupAt(e.target.value); setQuotePreview(null); setNotice(""); }} className="w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3.5 text-sm outline-none focus:border-[#AA151B]" />
                    <p className="mt-2 text-xs leading-5 text-[#625B5B]">{language === "ru" ? "Заказ будет предложен водителям ближе ко времени подачи, не раньше чем за 10 минут. Время указано по часовому поясу провинции подачи." : language === "en" ? "Drivers will receive the request closer to pickup time, no earlier than 10 minutes beforehand. Time uses the pickup province’s local time zone." : language === "fr" ? "La demande sera proposée aux chauffeurs à l’approche de l’heure prévue, au plus tôt 10 minutes avant. Heure locale du lieu de prise en charge." : "La solicitud se ofrecerá a los conductores cerca de la hora prevista, como máximo 10 minutos antes. Hora local del lugar de recogida."}</p>
                  </div>}
                </section>
                <section className="mt-5 rounded-2xl border border-[#F2E7E3] bg-[#FFFCF5] p-4" aria-labelledby="ride-requirements-title">
                  <h3 id="ride-requirements-title" className="mb-3 text-sm font-extrabold">{language === "ru" ? "Параметры поездки" : language === "en" ? "Ride requirements" : language === "fr" ? "Besoins du trajet" : "Detalles del viaje"}</h3>
                  <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[#625B5B]">{language === "ru" ? "Автомобиль" : language === "en" ? "Vehicle" : language === "fr" ? "Véhicule" : "Vehículo"}</p>
                    <div className="grid gap-2">
                      {([
                        { id: "standard" as const, title: language === "ru" ? "Стандарт" : language === "en" ? "Standard" : language === "fr" ? "Standard" : "Estándar", detail: language === "ru" ? "До 4 пассажиров · обычный багаж" : language === "en" ? "Up to 4 passengers · regular luggage" : language === "fr" ? "Jusqu’à 4 passagers · bagages standard" : "Hasta 4 pasajeros · equipaje estándar", icon: "🚘" },
                        { id: "estate" as const, title: language === "ru" ? "Универсал" : language === "en" ? "Estate" : language === "fr" ? "Break" : "Familiar", detail: language === "ru" ? "Больше места для багажа" : language === "en" ? "Extra luggage space" : language === "fr" ? "Plus d’espace pour les bagages" : "Más espacio para equipaje", icon: "🚙" },
                        { id: "minivan" as const, title: language === "ru" ? "Минивэн" : language === "en" ? "Minivan" : language === "fr" ? "Minibus" : "Minivan", detail: language === "ru" ? "6–8 пассажирских мест" : language === "en" ? "6–8 passenger seats" : language === "fr" ? "6–8 places passagers" : "6–8 plazas para pasajeros", icon: "🚐" },
                        { id: "premium" as const, title: language === "ru" ? "Премиум" : language === "en" ? "Premium" : language === "fr" ? "Premium" : "Premium", detail: language === "ru" ? "Только VTC · автомобили повышенного комфорта" : language === "en" ? "VTC only · higher-comfort vehicles" : language === "fr" ? "VTC uniquement · véhicules haut de gamme" : "Solo VTC · vehículos de gama alta", icon: "⭐" },
                        { id: "wheelchair_accessible" as const, title: language === "ru" ? "Для пассажира на коляске" : language === "en" ? "Wheelchair accessible" : language === "fr" ? "Accessible en fauteuil" : "Adaptado para silla de ruedas", detail: language === "ru" ? "Специально оборудованный автомобиль" : language === "en" ? "Vehicle with accessibility equipment" : language === "fr" ? "Véhicule avec équipement adapté" : "Vehículo con equipamiento accesible", icon: "♿" },
                      ]).filter(option => service === "vtc" || option.id !== "premium").map(option => <button key={option.id} type="button" aria-pressed={vehicleCategory === option.id} onClick={() => { setVehicleCategory(option.id); setQuotePreview(null); setNotice(""); }} className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${vehicleCategory === option.id ? "border-[#AA151B] bg-[#FFF0B8] ring-1 ring-[#AA151B]" : "border-[#E8D9D4] bg-white hover:border-[#F1BF00]"}`}>
                        <span className="text-2xl">{option.icon}</span><span className="min-w-0 flex-1"><span className="block font-extrabold">{option.title}</span><span className="mt-1 block text-xs text-[#625B5B]">{option.detail}</span></span><span className={`text-lg font-black ${vehicleCategory === option.id ? "text-[#AA151B]" : "text-[#A39A8E]"}`}>{vehicleCategory === option.id ? "✓" : "○"}</span>
                      </button>)}
                    </div>
                  </div>
                    <label className="text-xs font-bold">{language === "ru" ? "Пассажиры" : language === "en" ? "Passengers" : language === "fr" ? "Passagers" : "Pasajeros"}
                      <select value={passengerCount} onChange={e => { setPassengerCount(Number(e.target.value)); setQuotePreview(null); }} className="mt-1 w-full rounded-lg border border-[#E8D9D4] bg-white p-3 text-sm">{Array.from({length:8},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select>
                    </label>
                    <label className="text-xs font-bold">{language === "ru" ? "Чемоданы" : language === "en" ? "Suitcases" : language === "fr" ? "Valises" : "Maletas"}
                      <select value={suitcaseCount} onChange={e => { setSuitcaseCount(Number(e.target.value)); setQuotePreview(null); }} className="mt-1 w-full rounded-lg border border-[#E8D9D4] bg-white p-3 text-sm">{Array.from({length:13},(_,i)=><option key={i} value={i}>{i}</option>)}</select>
                    </label>
                    <label className="text-xs font-bold">{language === "ru" ? "Ручная кладь" : language === "en" ? "Hand luggage" : language === "fr" ? "Bagages cabine" : "Equipaje de mano"}
                      <select value={handLuggageCount} onChange={e => { setHandLuggageCount(Number(e.target.value)); setQuotePreview(null); }} className="mt-1 w-full rounded-lg border border-[#E8D9D4] bg-white p-3 text-sm">{Array.from({length:13},(_,i)=><option key={i} value={i}>{i}</option>)}</select>
                    </label>
                    <label className="text-xs font-bold">{language === "ru" ? "Негабаритный багаж" : language === "en" ? "Oversized items" : language === "fr" ? "Bagages volumineux" : "Equipaje especial"}
                      <select value={extraLuggageCount} onChange={e => { setExtraLuggageCount(Number(e.target.value)); setQuotePreview(null); }} className="mt-1 w-full rounded-lg border border-[#E8D9D4] bg-white p-3 text-sm">{Array.from({length:13},(_,i)=><option key={i} value={i}>{i}</option>)}</select>
                    </label>
                    <label className="col-span-2 text-xs font-bold">{language === "ru" ? "Детское кресло" : language === "en" ? "Child seat" : language === "fr" ? "Siège enfant" : "Silla infantil"}
                      <select value={childSeatType} onChange={e => { setChildSeatType(e.target.value as typeof childSeatType); setQuotePreview(null); }} className="mt-1 w-full rounded-lg border border-[#E8D9D4] bg-white p-3 text-sm">
                        <option value="none">{language === "ru" ? "Не требуется" : language === "en" ? "Not needed" : language === "fr" ? "Aucun" : "No se necesita"}</option>
                        <option value="infant">{language === "ru" ? "Для младенца (0+)" : language === "en" ? "Infant seat" : language === "fr" ? "Siège bébé" : "Grupo 0+"}</option>
                        <option value="child">{language === "ru" ? "Детское кресло" : language === "en" ? "Child seat" : language === "fr" ? "Siège enfant" : "Silla infantil"}</option>
                        <option value="booster">{language === "ru" ? "Бустер" : language === "en" ? "Booster" : language === "fr" ? "Rehausseur" : "Elevador"}</option>
                      </select>
                    </label>
                  </div>
                  <label className="mt-3 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={hasPet} onChange={e => { setHasPet(e.target.checked); setQuotePreview(null); }} className="h-4 w-4 accent-[#AA151B]" />{language === "ru" ? "Еду с животным" : language === "en" ? "Travelling with a pet" : language === "fr" ? "Voyage avec un animal" : "Viajo con mascota"}</label>
                  <label className="mt-3 flex items-start gap-2 text-sm font-semibold"><input type="checkbox" checked={airportMeetGreet} onChange={e => { setAirportMeetGreet(e.target.checked); setQuotePreview(null); }} className="mt-1 h-4 w-4 accent-[#AA151B]" /><span>{airportMeetGreetText}<span className="mt-1 block text-xs font-normal text-[#625B5B]">{language === "ru" ? "Только для подачи из аэропорта. Доплата, если она установлена, будет включена в расчёт." : language === "en" ? "Airport pickups only. Any configured surcharge will be included in the quote." : language === "fr" ? "Uniquement pour les départs d’aéroport. Tout supplément configuré sera inclus dans le devis." : "Solo recogidas en aeropuerto. Cualquier suplemento configurado se incluirá en el presupuesto."}</span></span></label>
                  <label className="mt-4 block text-xs font-bold">{t.specialRequirements}
                    <textarea value={specialRequirements} maxLength={500} onChange={e => { setSpecialRequirements(e.target.value); setQuotePreview(null); }} rows={3} placeholder={t.specialRequirementsPh} className="mt-1 w-full resize-y rounded-lg border border-[#E8D9D4] bg-white p-3 text-sm font-normal outline-none focus:border-[#AA151B]" />
                    <span className="mt-1 block text-right text-[11px] font-normal text-[#625B5B]">{specialRequirements.length}/500</span>
                  </label>
                  <p className="mt-2 text-xs leading-5 text-[#625B5B]">{language === "ru" ? "Эти данные нужны, чтобы подобрать автомобиль по вместимости и оснащению. Доплаты будут показаны отдельно после настройки тарифов." : language === "en" ? "These details help match vehicle capacity and equipment. Any surcharges will be shown separately once tariffs are configured." : language === "fr" ? "Ces informations servent à choisir un véhicule adapté. Les suppléments seront affichés séparément après configuration des tarifs." : "Estos datos permiten elegir un vehículo adecuado. Los suplementos se mostrarán por separado cuando se configuren las tarifas."}</p>
                </section>
                {quotePreview && service === "vtc" && <section className="mt-5 rounded-2xl border-2 border-[#AA151B] bg-white p-4 shadow-sm" aria-live="polite">
                  <div className="flex items-center justify-between gap-3"><span className="text-xs font-extrabold uppercase tracking-wide text-[#625B5B]">{language === "ru" ? "Расчёт маршрута" : language === "en" ? "Route estimate" : language === "fr" ? "Estimation du trajet" : "Estimación de ruta"}</span><span className="rounded-full bg-[#FFF0B8] px-3 py-1 text-xs font-bold text-[#80551B]">5 min</span></div>
                  {quotePreview.routePoints.length > 1 && <div className="mt-4"><SpainMap pickup={pickupCoordinates} routePoints={quotePreview.routePoints} showCities={false} showVehicleCount={false} language={language} title={language === "ru" ? "Маршрут поездки" : language === "en" ? "Trip route" : language === "fr" ? "Itinéraire" : "Ruta del viaje"} /></div>}<div className="mt-3 grid grid-cols-2 gap-3"><div><p className="text-xs font-bold uppercase text-[#625B5B]">{language === "ru" ? "Расстояние" : language === "en" ? "Distance" : language === "fr" ? "Distance" : "Distancia"}</p><p className="text-2xl font-black">{(quotePreview.distanceMeters / 1000).toFixed(0)} km</p></div><div><p className="text-xs font-bold uppercase text-[#625B5B]">{language === "ru" ? "В пути примерно" : language === "en" ? "Estimated time" : language === "fr" ? "Durée estimée" : "Tiempo aproximado"}</p><p className="text-2xl font-black">{Math.floor(quotePreview.durationSeconds / 3600)} h {Math.round((quotePreview.durationSeconds % 3600) / 60)} min</p></div></div>
                  <div className="mt-4 border-t border-[#E8E2D6] pt-3"><div className="flex justify-between gap-3 text-sm"><span>{language === "ru" ? "Базовый тариф маршрута" : language === "en" ? "Base route fare" : language === "fr" ? "Tarif de base du trajet" : "Tarifa base del trayecto"}</span><strong>{(quotePreview.baseAmountCents / 100).toLocaleString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES", { style: "currency", currency: "EUR" })}</strong></div>{quotePreview.categorySurchargeCents > 0 && <div className="mt-2 flex justify-between gap-3 text-sm"><span>{language === "ru" ? "Доплата за категорию автомобиля" : language === "en" ? "Vehicle category supplement" : language === "fr" ? "Supplément de catégorie" : "Suplemento por categoría"}</span><strong>{(quotePreview.categorySurchargeCents / 100).toLocaleString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES", { style: "currency", currency: "EUR" })}</strong></div>}{Object.entries(quotePreview.extrasBreakdown).map(([key, amount]) => <div key={key} className="mt-2 flex justify-between gap-3 text-sm"><span>{extraFeeLabels[key] || key}</span><strong>{(amount / 100).toLocaleString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES", { style: "currency", currency: "EUR" })}</strong></div>)}<div className="mt-3 flex justify-between gap-3 border-t border-[#E8E2D6] pt-3 text-base font-black"><span>{language === "ru" ? "Итого" : language === "en" ? "Total" : language === "fr" ? "Total" : "Total"}</span><strong>{(quotePreview.amountCents / 100).toLocaleString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES", { style: "currency", currency: "EUR" })}</strong></div><p className="mt-2 text-xs text-[#625B5B]">{language === "ru" ? "Дополнительные услуги указаны отдельными строками. Расчёт действует 5 минут." : language === "en" ? "Configured extras are listed separately. Quote valid for 5 minutes." : language === "fr" ? "Les suppléments configurés sont détaillés séparément. Devis valable 5 minutes." : "Los extras configurados aparecen desglosados. Presupuesto válido 5 minutos."}</p></div>
                  <button type="button" onClick={() => void confirmVtcQuote()} disabled={busy} className="mt-4 w-full rounded-xl bg-[#AA151B] px-4 py-3 font-extrabold text-white disabled:opacity-60">{busy ? t.sending : language === "ru" ? "Подтвердить заказ" : language === "en" ? "Confirm booking" : language === "fr" ? "Confirmer la réservation" : "Confirmar reserva"}</button>
                  <button type="button" onClick={() => setQuotePreview(null)} className="mt-2 w-full rounded-xl border border-[#E8D9D4] px-4 py-2 text-sm font-bold">{language === "ru" ? "Изменить параметры" : language === "en" ? "Change details" : language === "fr" ? "Modifier les détails" : "Cambiar detalles"}</button>
                </section>}
                <button type="submit" disabled={busy} className="mt-5 w-full rounded-xl bg-[#AA151B] px-5 py-4 font-extrabold text-white shadow-lg shadow-red-900/20 transition hover:-translate-y-0.5 hover:bg-[#870F16] disabled:cursor-wait disabled:opacity-60">{busy ? t.sending : t.search} <span aria-hidden="true">→</span></button>
                <div className="mt-3 flex items-center justify-center gap-4 text-sm font-bold"><a href="/login" className="text-[#AA151B] hover:underline">{t.login}</a><a href="/register" className="text-[#AA151B] hover:underline">{language === "ru" ? "Создать аккаунт" : language === "fr" ? "Créer un compte" : language === "en" ? "Create account" : "Crear cuenta"}</a><a href="/trips" className="text-[#AA151B] hover:underline">{t.myTrips}</a><a href="/account" className="text-[#AA151B] hover:underline">{language === "ru" ? "Личный кабинет" : language === "fr" ? "Mon compte" : language === "en" ? "My account" : "Mi cuenta"}</a><a href="/driver" className="text-[#AA151B] hover:underline">{language === "ru" ? "Кабинет водителя" : language === "fr" ? "Espace chauffeur" : language === "en" ? "Driver dashboard" : "Panel conductor"}</a></div>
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
          <div className="mt-7 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-[#625B5B]">
            {t.benefits.map((benefit) => <span key={benefit}>✓ {benefit}</span>)}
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
          <div className="flex flex-col gap-2 text-sm sm:items-end">
            <p className="text-white/80">{t.footerTag}</p>
            <a href="/support" className="font-bold text-[#F1BF00] underline decoration-[#F1BF00]/60 underline-offset-4 hover:text-white">
              {language === "ru" ? "Связаться с администрацией · Вопросы и жалобы" : language === "fr" ? "Contacter l’administration · Questions et réclamations" : language === "en" ? "Contact administration · Questions and complaints" : "Contactar con administración · Consultas y reclamaciones"}
            </a>
            <p className="text-xs text-white/65">© 2026 TAXIYA. {t.rights}</p>
          </div>
        </div>
      </footer>
    </main>
  );
}

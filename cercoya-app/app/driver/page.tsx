"use client";

import Link from "next/link";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import { useTaxiyaLanguage } from "@/lib/use-taxiya-language";

import { useCallback, useEffect, useRef, useState } from "react";

type Vehicle = {
  id: string;
  service_type: "taxi" | "vtc";
  make: string;
  model: string;
  plate_number: string;
  permit_reference: string | null;
  verification_status: "pending" | "approved" | "rejected" | "suspended";
  equipment_verification_status: "not_required" | "pending" | "verified" | "rejected";
  is_available: boolean;
  is_online: boolean;
  service_province: string | null;
  vehicle_category: "standard" | "estate" | "minivan" | "premium" | "wheelchair_accessible" | null;
  passenger_capacity: number | null;
  suitcase_capacity: number | null;
  hand_luggage_capacity: number | null;
  extra_luggage_capacity: number | null;
  accepts_pets: boolean;
  child_seat_types: string[];
  wheelchair_accessible: boolean;
  wheelchair_ramp_or_lift: boolean;
  wheelchair_securement_space: boolean;
  foldable_wheelchair_storage: boolean;
  child_stroller_capacity: number;
  bicycle_capacity: number;
  sports_equipment_capacity: number;
};
type Trip = {
  id: string;
  service_type: "taxi" | "vtc";
  scheduled_pickup_at: string | null;
  pickup_address: string;
  destination_address: string;
  status: "accepted" | "driver_arriving" | "in_progress";
  requested_at: string;
  driver_arrived_at: string | null;
  driver_arrival_accuracy_m: number | null;
  passenger_boarding_confirmed_at: string | null;
  waiting_duration_seconds: number | null;
};
type OpenTrip = { offer_id: string; trip_id: string; vehicle_id: string; expires_at: string; scheduled_pickup_at: string | null; service_type: "taxi" | "vtc"; pickup_address: string; destination_address: string; pickup_province: string | null; requested_at: string; passenger_count: number; suitcase_count: number; hand_luggage_count: number; extra_luggage_count: number; has_pet: boolean; child_seat_type: "none" | "infant" | "child" | "booster"; special_requirements: string | null; requires_wheelchair_access: boolean; requires_foldable_wheelchair_storage: boolean; requires_child_stroller: boolean; requires_bicycle_transport: boolean; requires_sports_equipment_transport: boolean; vehicle_category: "standard" | "estate" | "minivan" | "premium" | "wheelchair_accessible"; };

const words = {
  es: { title: "Panel del conductor", subtitle: "Gestiona tu vehículo y tus viajes.", login: "Inicia sesión para acceder al panel del conductor.", loading: "Cargando tus datos…", empty: "No hay vehículos asociados a esta cuenta. Registra tu vehículo primero.", error: "No se pudieron cargar los datos.", refresh: "Actualizar", available: "Disponible para recibir viajes", unavailable: "No disponible", pending: "Pendiente de verificación", approved: "Verificado", rejected: "Verificación rechazada", suspended: "Suspendido", enable: "Activar disponibilidad", disable: "Dejar de recibir viajes", saving: "Guardando…", saved: "Disponibilidad actualizada.", saveError: "No se pudo cambiar la disponibilidad.", permit: "Permiso", back: "Volver al inicio", taxi: "Taxi", vtc: "VTC", register: "Registrar vehículo", trips: "Viajes asignados", openRequests: "Solicitudes disponibles", noOpenRequests: "No hay solicitudes compatibles en este momento.", accept: "Aceptar pedido", decline: "Rechazar", offerExpires: "Responder antes de", scheduledPickup: "Hora de recogida", asapPickup: "Lo antes posible", accepting: "Aceptando…", acceptedRequest: "Pedido aceptado correctamente.", acceptError: "No se pudo aceptar el pedido.", declineError: "No se pudo rechazar la solicitud.", noTrips: "No tienes viajes activos.", from: "Recogida", to: "Destino", accepted: "Pedido aceptado", driver_arriving: "En camino al pasajero", in_progress: "Viaje en curso", go: "Ir al pasajero", markArrived: "Confirmar llegada por GPS", waitingPassenger: "Esperando confirmación de embarque del pasajero", passengerBoarded: "Embarque confirmado", waitTime: "Tiempo de espera", start: "Iniciar viaje", complete: "Completar viaje", tripSaved: "Estado del viaje actualizado.", tripError: "No se pudo actualizar el viaje.", payouts: "Configurar cobros", payoutsText: "Conecta tu cuenta bancaria de forma segura para recibir tus pagos.", payoutReady: "Cuenta de cobros activa.", payoutPending: "Completa la configuración de Stripe para recibir pagos.", payoutsBusy: "Abriendo Stripe…", payoutsError: "No se pudo iniciar la configuración de cobros.", gpsActive: "GPS activo: compartiendo tu ubicación para recibir solicitudes.", gpsWaiting: "El GPS se activa al aceptar un viaje.", gpsDenied: "Permite la ubicación en el teléfono para compartir tu posición.", gpsSyncError: "No se pudo enviar la ubicación. Comprueba tu conexión y los permisos GPS.", offerPassengers: "Pasajeros", offerSuitcases: "Maletas", offerHandLuggage: "Equipaje de mano", offerExtraLuggage: "Bultos voluminosos", offerPet: "Viaja con animal", offerChildSeat: "Silla infantil", offerSpecial: "Requisitos adicionales", capacityTitle: "Capacidad y equipamiento", passengers: "Plazas para pasajeros", suitcases: "Maletas grandes", handLuggage: "Equipaje de mano", extraLuggage: "Bultos voluminosos", pets: "Acepta animales", childSeats: "Sillas infantiles disponibles", infantSeat: "Bebé", childSeat: "Niño", boosterSeat: "Elevador", saveCapacity: "Guardar capacidad", capacitySaved: "Capacidad del vehículo guardada.", capacityError: "No se pudo guardar la capacidad.", offlineToEdit: "Desconecta el vehículo para editar estos datos.", rating: "Tu valoración", reviews: "valoraciones", documentAlerts: "Avisos de documentos", viewDocumentAlerts: "Ver avisos",  },
  en: { title: "Driver dashboard", subtitle: "Manage your vehicle and trips.", login: "Sign in to access the driver dashboard.", loading: "Loading your information…", empty: "No vehicles are linked to this account. Register a vehicle first.", error: "Could not load your information.", refresh: "Refresh", available: "Available for ride requests", unavailable: "Unavailable", pending: "Verification pending", approved: "Verified", rejected: "Verification rejected", suspended: "Suspended", enable: "Go available", disable: "Stop receiving rides", saving: "Saving…", saved: "Availability updated.", saveError: "Could not change availability.", permit: "Permit", back: "Back to home", taxi: "Taxi", vtc: "VTC", register: "Register vehicle", trips: "Assigned trips", openRequests: "Available requests", noOpenRequests: "There are no matching requests right now.", accept: "Accept ride", decline: "Decline", offerExpires: "Respond before", scheduledPickup: "Pickup time", asapPickup: "As soon as possible", accepting: "Accepting…", acceptedRequest: "Ride assigned successfully.", acceptError: "Could not accept this request.", declineError: "Could not decline this request.", noTrips: "You have no active trips.", from: "Pickup", to: "Destination", accepted: "Ride accepted", driver_arriving: "On the way to passenger", in_progress: "Ride in progress", go: "Head to passenger", markArrived: "Confirm arrival by GPS", waitingPassenger: "Waiting for passenger boarding confirmation", passengerBoarded: "Boarding confirmed", waitTime: "Waiting time", start: "Start ride", complete: "Complete ride", tripSaved: "Trip status updated.", tripError: "Could not update the trip.", payouts: "Set up payouts", payoutsText: "Securely connect your bank account to receive payouts.", payoutReady: "Payout account is active.", payoutPending: "Complete Stripe setup to receive payouts.", payoutsBusy: "Opening Stripe…", payoutsError: "Could not start payout setup.", gpsActive: "GPS active: sharing your location to receive ride requests.", gpsWaiting: "GPS starts when you accept a ride.", gpsDenied: "Allow location access on your phone to share your position.", gpsSyncError: "Could not send your location. Check your connection and GPS permissions.", offerPassengers: "Passengers", offerSuitcases: "Suitcases", offerHandLuggage: "Hand luggage", offerExtraLuggage: "Oversized items", offerPet: "Travelling with a pet", offerChildSeat: "Child seat", offerSpecial: "Additional requirements", capacityTitle: "Capacity and equipment", passengers: "Passenger seats", suitcases: "Suitcases", handLuggage: "Hand luggage", extraLuggage: "Oversized items", pets: "Accepts pets", childSeats: "Child seats available", infantSeat: "Infant", childSeat: "Child", boosterSeat: "Booster", saveCapacity: "Save vehicle capacity", capacitySaved: "Vehicle capacity saved.", capacityError: "Could not save vehicle capacity.", offlineToEdit: "Take the vehicle offline to edit these details.", rating: "Your rating", reviews: "ratings", documentAlerts: "Document alerts", viewDocumentAlerts: "View alerts",  },
  ru: { title: "Кабинет водителя", subtitle: "Управление автомобилем и заказами.", login: "Войдите в аккаунт, чтобы открыть кабинет водителя.", loading: "Загружаем ваши данные…", empty: "К этому аккаунту пока не привязаны автомобили. Сначала зарегистрируйте автомобиль.", error: "Не удалось загрузить данные.", refresh: "Обновить", available: "Доступен для заказов", unavailable: "Не доступен", pending: "Ожидает проверки", approved: "Проверен", rejected: "Проверка отклонена", suspended: "Приостановлен", enable: "Выйти на линию", disable: "Приостановить приём заказов", saving: "Сохраняем…", saved: "Доступность обновлена.", saveError: "Не удалось изменить доступность.", permit: "Разрешение", back: "На главную", taxi: "Такси", vtc: "VTC", register: "Зарегистрировать автомобиль", trips: "Назначенные поездки", openRequests: "Доступные заказы", noOpenRequests: "Подходящих заказов сейчас нет.", accept: "Принять заказ", decline: "Отказаться", offerExpires: "Ответить до", scheduledPickup: "Время подачи", asapPickup: "Как можно скорее", accepting: "Принимаем…", acceptedRequest: "Заказ успешно принят.", acceptError: "Не удалось принять заказ.", declineError: "Не удалось отклонить заказ.", noTrips: "Активных поездок пока нет.", from: "Откуда", to: "Куда", accepted: "Заказ принят", driver_arriving: "Еду к пассажиру", in_progress: "Поездка началась", go: "Еду к пассажиру", markArrived: "Подтвердить прибытие по GPS", waitingPassenger: "Ожидаем подтверждение посадки пассажиром", passengerBoarded: "Посадка подтверждена", waitTime: "Время ожидания", start: "Начать поездку", complete: "Завершить поездку", tripSaved: "Статус поездки обновлён.", tripError: "Не удалось обновить поездку.", payouts: "Настроить выплаты", payoutsText: "Безопасно подключите банковский счёт для получения выплат.", payoutReady: "Приём выплат настроен.", payoutPending: "Завершите настройку Stripe, чтобы получать выплаты.", payoutsBusy: "Открываем Stripe…", payoutsError: "Не удалось начать настройку выплат.", gpsActive: "GPS включён: передаём местоположение, чтобы получать заказы.", gpsWaiting: "GPS включится после принятия заказа.", gpsDenied: "Разреши доступ к геолокации телефона, чтобы передавать местоположение.", gpsSyncError: "Не удалось передать координаты. Проверь интернет и доступ к GPS.", offerPassengers: "Пассажиры", offerSuitcases: "Чемоданы", offerHandLuggage: "Ручная кладь", offerExtraLuggage: "Негабаритный багаж", offerPet: "С животным", offerChildSeat: "Детское кресло", offerSpecial: "Дополнительные требования", capacityTitle: "Вместимость и оснащение", passengers: "Пассажирских мест", suitcases: "Чемоданов", handLuggage: "Ручная кладь", extraLuggage: "Негабаритный багаж", pets: "Принимает животных", childSeats: "Детские кресла", infantSeat: "Для младенца", childSeat: "Для ребёнка", boosterSeat: "Бустер", saveCapacity: "Сохранить параметры автомобиля", capacitySaved: "Параметры автомобиля сохранены.", capacityError: "Не удалось сохранить параметры автомобиля.", offlineToEdit: "Для изменения параметров автомобиль должен быть не на линии.", rating: "Ваша оценка", reviews: "оценок", documentAlerts: "Предупреждения о документах", viewDocumentAlerts: "Открыть",  },
  fr: { title: "Espace chauffeur", subtitle: "Gérez votre véhicule et vos trajets.", login: "Connectez-vous pour accéder à votre espace chauffeur.", loading: "Chargement…", empty: "Aucun véhicule n'est associé à ce compte. Enregistrez d'abord un véhicule.", error: "Impossible de charger vos informations.", refresh: "Actualiser", available: "Disponible pour les demandes", unavailable: "Indisponible", pending: "Vérification en attente", approved: "Vérifié", rejected: "Vérification refusée", suspended: "Suspendu", enable: "Activer la disponibilité", disable: "Ne plus recevoir de trajets", saving: "Enregistrement…", saved: "Disponibilité mise à jour.", saveError: "Impossible de modifier la disponibilité.", permit: "Autorisation", back: "Accueil", taxi: "Taxi", vtc: "VTC", register: "Enregistrer un véhicule", trips: "Trajets attribués", openRequests: "Demandes disponibles", noOpenRequests: "Aucune demande compatible pour le moment.", accept: "Accepter le trajet", decline: "Refuser", offerExpires: "Répondre avant", scheduledPickup: "Heure de prise en charge", asapPickup: "Dès que possible", accepting: "Acceptation…", acceptedRequest: "Trajet attribué avec succès.", acceptError: "Impossible d’accepter cette demande.", declineError: "Impossible de refuser cette demande.", noTrips: "Aucun trajet actif.", from: "Départ", to: "Destination", accepted: "Trajet accepté", driver_arriving: "En route vers le passager", in_progress: "Trajet en cours", go: "Aller au passager", markArrived: "Confirmer l’arrivée par GPS", waitingPassenger: "En attente de la confirmation d’embarquement du passager", passengerBoarded: "Embarquement confirmé", waitTime: "Temps d’attente", start: "Démarrer le trajet", complete: "Terminer le trajet", tripSaved: "Statut du trajet mis à jour.", tripError: "Impossible de mettre à jour le trajet.", payouts: "Configurer les versements", payoutsText: "Connectez votre compte bancaire en toute sécurité pour recevoir vos versements.", payoutReady: "Le compte de versement est actif.", payoutPending: "Terminez la configuration Stripe pour recevoir les versements.", payoutsBusy: "Ouverture de Stripe…", payoutsError: "Impossible de démarrer la configuration des versements.", gpsActive: "GPS actif : votre position est partagée pour recevoir des demandes.", gpsWaiting: "Le GPS démarre après acceptation d’un trajet.", gpsDenied: "Autorisez la localisation sur votre téléphone pour partager votre position.", gpsSyncError: "Position non transmise. Vérifiez la connexion et les autorisations GPS.", offerPassengers: "Passagers", offerSuitcases: "Valises", offerHandLuggage: "Bagages à main", offerExtraLuggage: "Bagages volumineux", offerPet: "Avec un animal", offerChildSeat: "Siège enfant", offerSpecial: "Exigences supplémentaires", capacityTitle: "Capacité et équipements", passengers: "Places passagers", suitcases: "Valises", handLuggage: "Bagages à main", extraLuggage: "Bagages volumineux", pets: "Accepte les animaux", childSeats: "Sièges enfants disponibles", infantSeat: "Bébé", childSeat: "Enfant", boosterSeat: "Rehausseur", saveCapacity: "Enregistrer la capacité", capacitySaved: "Capacité du véhicule enregistrée.", capacityError: "Impossible d’enregistrer la capacité.", offlineToEdit: "Le véhicule doit être hors ligne pour modifier ces informations.", rating: "Votre note", reviews: "avis", documentAlerts: "Alertes sur les documents", viewDocumentAlerts: "Voir les alertes",  },
} as const;
type Language = keyof typeof words;

export default function DriverPage() {
  const [language, setLanguage] = useTaxiyaLanguage();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [documentAlertCount, setDocumentAlertCount] = useState(0);
  const [ratingSummary, setRatingSummary] = useState({ average: 0, count: 0 });
  const [trips, setTrips] = useState<Trip[]>([]);
  const [openTrips, setOpenTrips] = useState<OpenTrip[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [payoutBusy, setPayoutBusy] = useState(false);
  const [payoutReady, setPayoutReady] = useState(false);
  const [payoutStatusChecked, setPayoutStatusChecked] = useState(false);
  const [payoutMessage, setPayoutMessage] = useState("");
  const [gpsMessage, setGpsMessage] = useState("");
  const lastGpsSentAt = useRef(0);
  const lastVehicleGpsSentAt = useRef(0);
  const loadDataInFlight = useRef(false);
  const seenOpenTripIds = useRef<Set<string> | null>(null);
  const t = words[language];
  const activeTripId = trips[0]?.id;
  const onlineVehicleIds = vehicles.filter((vehicle) => vehicle.verification_status === "approved" && vehicle.is_online).map((vehicle) => vehicle.id).join(",");

  const loadData = useCallback(async (showLoading = true) => {
    if (loadDataInFlight.current) return;
    loadDataInFlight.current = true;
    if (showLoading) {
      setLoading(true);
      setMessage("");
    }
    try {
      const session = await getTaxiyaSession();
      if (!session) { setMessage(t.login); setVehicles([]); setTrips([]); setOpenTrips([]); setDocumentAlertCount(0); return; }
      const url = "/api/supabase";
          if (!url) throw new Error(t.error);
      const headers: Record<string, string> = {};
      const [vehicleResponse, tripResponse, openTripResponse, ratingResponse, documentAlertsResponse] = await Promise.all([
        fetch("/api/supabase/rest/v1/vehicles?select=id,service_type,make,model,plate_number,permit_reference,verification_status,equipment_verification_status,is_available,is_online,service_province,vehicle_category,passenger_capacity,suitcase_capacity,hand_luggage_capacity,extra_luggage_capacity,accepts_pets,child_seat_types,wheelchair_accessible,wheelchair_ramp_or_lift,wheelchair_securement_space,foldable_wheelchair_storage,child_stroller_capacity,bicycle_capacity,sports_equipment_capacity&order=created_at.desc", { headers, cache: "no-store" }),
        fetch("/api/supabase/rest/v1/trips?select=id,service_type,scheduled_pickup_at,pickup_address,destination_address,status,requested_at,driver_arrived_at,driver_arrival_accuracy_m,passenger_boarding_confirmed_at,waiting_duration_seconds&assigned_driver_id=eq." + encodeURIComponent(session.user_id) + "&status=in.(accepted,driver_arriving,in_progress)&order=requested_at.asc", { headers, cache: "no-store" }),
        fetch("/api/supabase/rest/v1/rpc/get_my_trip_offers", { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: "{}", cache: "no-store" }),
        fetch("/api/supabase/rest/v1/trip_ratings?select=stars&driver_id=eq." + encodeURIComponent(session.user_id), { headers, cache: "no-store" }),
        fetch("/api/supabase/rest/v1/driver_document_alerts?select=id,alert_type&read_at=is.null&order=created_at.desc&limit=100", { headers, cache: "no-store" }),
      ]);
      if (!vehicleResponse.ok || !tripResponse.ok || !openTripResponse.ok || !ratingResponse.ok || !documentAlertsResponse.ok) throw new Error(t.error);
      setVehicles(await vehicleResponse.json() as Vehicle[]);
      setTrips(await tripResponse.json() as Trip[]);
      setOpenTrips(await openTripResponse.json() as OpenTrip[]);
      const ratings = await ratingResponse.json() as Array<{ stars: number }>;
      const documentAlerts = await documentAlertsResponse.json() as Array<{ id: string; alert_type: string }>;
      setDocumentAlertCount(documentAlerts.length);
      setRatingSummary({ average: ratings.length ? ratings.reduce((sum, item) => sum + item.stars, 0) / ratings.length : 0, count: ratings.length });
    } catch {
      // Background polling must not erase a successful action message or
      // replace the page with a transient refresh error.
      if (showLoading) setMessage(t.error);
    } finally {
      loadDataInFlight.current = false;
      if (showLoading) setLoading(false);
    }
  }, [t]);

  useEffect(() => { void Promise.resolve().then(() => loadData()); }, [loadData]);

  useEffect(() => {
    let active = true;
    async function checkPayoutStatus() {
      const session = await getTaxiyaSession();
      if (!session) { if (active) setPayoutStatusChecked(true); return; }
      try {
        const response = await fetch("/api/stripe/connect/status", { headers: {}, cache: "no-store" });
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

  useEffect(() => {
    const vehicleIds = onlineVehicleIds ? onlineVehicleIds.split(",") : [];
    if (vehicleIds.length === 0 || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(async (position) => {
      const now = Date.now();
      if (now - lastVehicleGpsSentAt.current < 15000) return;
      const session = await getTaxiyaSession();
      if (!session) return;
            const url = "/api/supabase";
          if (!url) return;
      lastVehicleGpsSentAt.current = now;
      const locationResults = await Promise.all(vehicleIds.map(async (vehicleId) => {
        try {
          const response = await fetch("/api/supabase/rest/v1/rpc/update_my_vehicle_location", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ p_vehicle_id: vehicleId, p_latitude: position.coords.latitude, p_longitude: position.coords.longitude }),
          });
          if (!response.ok) return false;
          return await response.json().catch(() => false) === true;
        } catch { return false; }
      }));
      setGpsMessage(locationResults.every(Boolean) ? t.gpsActive : t.gpsSyncError);
    }, () => setGpsMessage(t.gpsDenied), { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
    return () => navigator.geolocation.clearWatch(watchId);
  }, [onlineVehicleIds, t]);

  useEffect(() => {
    if (!activeTripId) {
      return;
    }
    if (!navigator.geolocation) {
      const timer = window.setTimeout(() => setGpsMessage(t.gpsDenied), 0);
      return () => window.clearTimeout(timer);
    }

    const watchId = navigator.geolocation.watchPosition(
      async (position) => {
        const now = Date.now();
        if (now - lastGpsSentAt.current < 15000) return;
        const session = await getTaxiyaSession();
        if (!session) return;
                const url = "/api/supabase";
              if (!url) return;
        lastGpsSentAt.current = now;
        try {
          const response = await fetch("/api/supabase/rest/v1/rpc/update_driver_trip_location", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              p_trip_id: activeTripId,
              p_latitude: position.coords.latitude,
              p_longitude: position.coords.longitude,
            }),
          });
          const updated = response.ok ? await response.json().catch(() => false) : false;
          if (updated === true) setGpsMessage(t.gpsActive);
          else setGpsMessage(t.gpsDenied);
        } catch {
          setGpsMessage(t.gpsDenied);
        }
      },
      () => setGpsMessage(t.gpsDenied),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [activeTripId, t]);

  useEffect(() => {
    const currentIds = new Set(openTrips.map((trip) => trip.trip_id));
    if (seenOpenTripIds.current === null) {
      seenOpenTripIds.current = currentIds;
      return;
    }
    const newlyOffered = openTrips.filter((trip) => !seenOpenTripIds.current?.has(trip.trip_id));
    seenOpenTripIds.current = currentIds;
    const online = vehicles.some((vehicle) => vehicle.verification_status === "approved" && vehicle.is_online && vehicle.is_available);
    if (!online || !("Notification" in window) || Notification.permission !== "granted") return;
    for (const trip of newlyOffered) {
      new Notification("TAXIYA · " + t.openRequests, {
        body: trip.pickup_address + " → " + trip.destination_address,
        tag: "taxiya-trip-" + trip.trip_id,
      });
    }
  }, [openTrips, vehicles, t]);

  async function toggleAvailability(vehicle: Vehicle) {
    if (!vehicle.is_online && "Notification" in window && Notification.permission === "default") {
      void Notification.requestPermission();
    }
    const session = await getTaxiyaSession();
    if (!session) { setMessage(t.login); return; }
    const url = "/api/supabase";
      if (!url) { setMessage(t.error); return; }
    setSaving(vehicle.id); setMessage("");
    try {
      const response = await fetch("/api/supabase/rest/v1/rpc/set_vehicle_availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ p_vehicle_id: vehicle.id, p_is_available: !vehicle.is_online }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result !== true) throw new Error(t.saveError);
      await loadData(); setMessage(t.saved);
    } catch (error) { setMessage(error instanceof Error ? error.message : t.saveError); }
    finally { setSaving(null); }
  }

  async function saveVehicleCapacity(vehicle: Vehicle) {
    const session = await getTaxiyaSession();
    if (!session) { setMessage(t.login); return; }
    if (vehicle.is_online || vehicle.is_available) { setMessage(t.offlineToEdit); return; }
    if (!vehicle.vehicle_category || vehicle.passenger_capacity === null || vehicle.suitcase_capacity === null || vehicle.hand_luggage_capacity === null || vehicle.extra_luggage_capacity === null) {
      setMessage(t.capacityError); return;
    }
    setSaving(vehicle.id); setMessage("");
    try {
      const response = await fetch("/api/supabase/rest/v1/rpc/update_my_vehicle_capacity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          p_vehicle_id: vehicle.id,
          p_vehicle_category: vehicle.vehicle_category,
          p_passenger_capacity: vehicle.passenger_capacity,
          p_suitcase_capacity: vehicle.suitcase_capacity,
          p_hand_luggage_capacity: vehicle.hand_luggage_capacity,
          p_extra_luggage_capacity: vehicle.extra_luggage_capacity,
          p_accepts_pets: vehicle.accepts_pets,
          p_child_seat_types: vehicle.child_seat_types,
          p_wheelchair_accessible: vehicle.wheelchair_accessible,
          p_wheelchair_ramp_or_lift: vehicle.wheelchair_ramp_or_lift,
          p_wheelchair_securement_space: vehicle.wheelchair_securement_space,
          p_foldable_wheelchair_storage: vehicle.foldable_wheelchair_storage,
          p_child_stroller_capacity: vehicle.child_stroller_capacity,
          p_bicycle_capacity: vehicle.bicycle_capacity,
          p_sports_equipment_capacity: vehicle.sports_equipment_capacity,
        }),
      });
      const result = response.ok ? await response.json().catch(() => false) : false;
      if (result !== true) throw new Error(t.capacityError);
      await loadData(false);
      setMessage(t.capacitySaved);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t.capacityError);
    } finally { setSaving(null); }
  }

  async function acceptTrip(trip: OpenTrip) {
    const session = await getTaxiyaSession();
    if (!session) { setMessage(t.login); return; }
    const url = "/api/supabase";
      if (!url) { setMessage(t.error); return; }
    setSaving(trip.trip_id); setMessage("");
    try {
      const response = await fetch("/api/supabase/rest/v1/rpc/accept_trip_request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ p_trip_id: trip.trip_id, p_vehicle_id: trip.vehicle_id }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result !== true) throw new Error(t.acceptError);
      await loadData(); setMessage(t.acceptedRequest);
    } catch (error) { setMessage(error instanceof Error ? error.message : t.acceptError); }
    finally { setSaving(null); }
  }

  async function declineTrip(trip: OpenTrip) {
    const session = await getTaxiyaSession();
    if (!session) { setMessage(t.login); return; }
    const url = "/api/supabase";
      if (!url) { setMessage(t.error); return; }
    setSaving(trip.trip_id); setMessage("");
    try {
      const response = await fetch("/api/supabase/rest/v1/rpc/decline_trip_offer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ p_offer_id: trip.offer_id }),
      });
      const result = response.ok ? await response.json().catch(() => false) : false;
      if (!response.ok || result !== true) throw new Error(t.declineError);
      await loadData();
    } catch (error) { setMessage(error instanceof Error ? error.message : t.declineError); }
    finally { setSaving(null); }
  }

  async function markDriverArrived(trip: Trip) {
    const session = await getTaxiyaSession();
    if (!session) { setMessage(t.login); return; }
    if (!navigator.geolocation) { setMessage(t.gpsDenied); return; }
    setSaving(trip.id); setMessage("");
    navigator.geolocation.getCurrentPosition(async (position) => {
      try {
        const locationResponse = await fetch("/api/supabase/rest/v1/rpc/update_driver_trip_location", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ p_trip_id: trip.id, p_latitude: position.coords.latitude, p_longitude: position.coords.longitude }),
        });
        if (!locationResponse.ok || await locationResponse.json().catch(() => false) !== true) throw new Error(t.gpsSyncError);
        const response = await fetch("/api/supabase/rest/v1/rpc/mark_driver_arrived", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ p_trip_id: trip.id, p_accuracy_m: position.coords.accuracy }),
        });
        const result = response.ok ? await response.json().catch(() => null) : null;
        if (!response.ok || typeof result !== "string") {
          const detail = result && typeof result === "object" && "message" in result ? String((result as {message: unknown}).message) : "";
          throw new Error(detail || t.tripError);
        }
        await loadData(); setMessage(t.tripSaved);
      } catch (error) { setMessage(error instanceof Error ? error.message : t.tripError); }
      finally { setSaving(null); }
    }, () => { setMessage(t.gpsDenied); setSaving(null); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  }

  async function advanceTrip(trip: Trip) {
    const next = trip.status === "accepted" ? "driver_arriving" : trip.status === "driver_arriving" ? "in_progress" : "completed";
    if (trip.status === "driver_arriving" && (!trip.driver_arrived_at || !trip.passenger_boarding_confirmed_at)) {
      setMessage(!trip.driver_arrived_at ? t.markArrived : t.waitingPassenger); return;
    }
    const session = await getTaxiyaSession();
    if (!session) { setMessage(t.login); return; }
    const url = "/api/supabase";
      if (!url) { setMessage(t.error); return; }
    setSaving(trip.id); setMessage("");
    try {
      const rpcName = next === "completed" ? "complete_driver_trip" : "update_driver_trip_status";
      const rpcBody = next === "completed"
        ? { p_trip_id: trip.id }
        : { p_trip_id: trip.id, p_new_status: next };
      const response = await fetch("/api/supabase/rest/v1/rpc/" + rpcName, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rpcBody),
      });
      const result = response.ok ? await response.json().catch(() => null) : null;
      const expectedResult = next === "completed" ? "completed" : next;
      if (!response.ok || result !== expectedResult) {
        const detail = result && typeof result === "object" && "message" in result ? String((result as {message: unknown}).message) : "";
        throw new Error(detail || t.tripError);
      }
      await loadData(); setMessage(t.tripSaved);
    } catch (error) { setMessage(error instanceof Error ? error.message : t.tripError); }
    finally { setSaving(null); }
  }

  async function setupPayouts() {
    const session = await getTaxiyaSession();
    if (!session) { setPayoutMessage(t.login); return; }
    setPayoutBusy(true);
    setPayoutMessage("");
    try {
      const response = await fetch("/api/stripe/connect", {
        method: "POST",
        headers: {},
      });
      const result = await response.json() as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error || t.payoutsError);
      window.location.assign(result.url);
    } catch (error) {
      setPayoutMessage(error instanceof Error ? error.message : t.payoutsError);
    } finally {
      setPayoutBusy(false);
    }
  }

  const statusLabel = (status: Vehicle["verification_status"]) => status === "pending" ? t.pending : status === "approved" ? t.approved : status === "rejected" ? t.rejected : t.suspended;
  const tripStatus = (status: Trip["status"]) => t[status];

  return (
    <main className="min-h-screen bg-white px-5 py-8 text-[#28191A] sm:py-14">
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-10 h-2 bg-[linear-gradient(to_right,#AA151B_0%,#AA151B_33.33%,#F1BF00_33.33%,#F1BF00_66.66%,#AA151B_66.66%,#AA151B_100%)]" />
      <div className="mx-auto max-w-3xl">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="text-lg font-black tracking-[0.17em] text-[#AA151B]">TAXIYA</Link>
          <div className="flex items-center gap-1 rounded-full border border-[#E5E5E5] bg-white p-1">
            {(["es", "en", "ru", "fr"] as const).map((code) => <button key={code} type="button" onClick={() => setLanguage(code)} className={`rounded-full px-3 py-2 text-xs font-extrabold uppercase ${language === code ? "bg-[#AA151B] text-white" : "text-[#625B5B]"}`}>{code}</button>)}
          </div>
        </header>
        <section className="rounded-[2rem] border border-[#E5E5E5] bg-white p-6 shadow-[0_24px_70px_-35px_rgba(135,15,22,0.16)] sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><h1 className="text-3xl font-black tracking-tight">{t.title}</h1>
      {documentAlertCount > 0 && <Link href="/driver/documents" className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-[#AA151B]/30 bg-[#FFF1F0] px-4 py-3 text-sm font-bold text-[#7D1116]"><span>{t.documentAlerts}</span><span className="flex items-center gap-2"><span className="rounded-full bg-[#AA151B] px-2.5 py-1 text-xs font-extrabold text-white">{documentAlertCount}</span><span>{t.viewDocumentAlerts}</span></span></Link>}<p className="mt-2 text-sm text-[#625B5B]">{t.subtitle}</p></div>
            <button type="button" onClick={() => void loadData()} disabled={loading} className="rounded-xl border border-[#E5E5E5] px-4 py-2.5 text-sm font-bold text-[#AA151B] disabled:opacity-50">{t.refresh}</button>
          </div>
          <div className="mt-7 rounded-2xl border border-[#E5E5E5] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div><h2 className="font-extrabold">{t.payouts}</h2><p className="mt-1 text-sm text-[#625B5B]">{t.payoutsText}</p></div>
              <button type="button" onClick={() => void setupPayouts()} disabled={payoutBusy} className="rounded-xl bg-[#AA151B] px-4 py-3 text-sm font-extrabold text-white disabled:opacity-60">{payoutBusy ? t.payoutsBusy : t.payouts} →</button>
            </div>
            {payoutStatusChecked && <p className={`mt-3 text-sm font-semibold ${payoutReady ? "text-[#AA151B]" : "text-[#80551b]"}`}>{payoutReady ? t.payoutReady : t.payoutPending}</p>}
            {payoutMessage && <p role="status" className="mt-3 text-sm text-[#80551b]">{payoutMessage}</p>}
          </div>
          {ratingSummary.count > 0 && <div className="mt-5 rounded-2xl border border-[#E5E5E5] bg-[#FFF9E5] p-5">
            <p className="text-xs font-extrabold uppercase tracking-wide text-[#625B5B]">{t.rating}</p>
            <div className="mt-1 flex items-baseline gap-2"><span className="text-3xl font-black text-[#AA151B]">{ratingSummary.average.toFixed(1)} / 5</span><span className="text-sm text-[#625B5B]">★ · {ratingSummary.count} {t.reviews}</span></div>
          </div>}
          {loading && <p className="mt-8 text-sm text-[#625B5B]">{t.loading}</p>}
          {!loading && message && <p role="status" className="mt-7 rounded-xl bg-[#fff4e5] p-4 text-sm leading-6 text-[#80551b]">{message}</p>}
          {!loading && vehicles.length === 0 && !message && <div className="mt-7 rounded-xl bg-[#F1BF00] p-5"><p className="text-sm text-[#625B5B]">{t.empty}</p><Link href="/register?role=driver" className="mt-4 inline-block text-sm font-bold text-[#AA151B] hover:underline">{t.register} →</Link></div>}
          {!loading && vehicles.length > 0 && <div className="mt-7 space-y-4">
            {vehicles.map((vehicle) => <article key={vehicle.id} className="rounded-2xl border border-[#E5E5E5] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="rounded-full bg-[#F1BF00] px-3 py-1 text-xs font-extrabold uppercase text-[#AA151B]">{vehicle.service_type === "taxi" ? t.taxi : t.vtc}</span>
                <span className="text-xs font-bold text-[#625B5B]">{statusLabel(vehicle.verification_status)}</span>
              </div>
              <h2 className="mt-4 text-lg font-extrabold">{vehicle.make} {vehicle.model}</h2>
              <p className="mt-1 text-sm text-[#625B5B]">{vehicle.plate_number}</p>
              <p className="mt-2 text-xs text-[#625B5B]">{t.permit}: {vehicle.permit_reference || "—"}</p>
              <div className="mt-5 border-t border-[#E5E5E5] pt-4">
                <h3 className="text-sm font-extrabold">{t.capacityTitle}</h3>
                {(vehicle.is_online || vehicle.is_available) && <p className="mt-2 text-xs text-[#80551b]">{t.offlineToEdit}</p>}
                
                <label className="mt-3 block text-xs font-semibold text-[#625B5B]">
                  {language === "ru" ? "Категория автомобиля" : language === "en" ? "Vehicle category" : language === "fr" ? "Catégorie du véhicule" : "Categoría del vehículo"}
                  <select value={vehicle.vehicle_category || ""} disabled={vehicle.is_online || vehicle.is_available || saving === vehicle.id}
                    onChange={(event) => setVehicles((current) => current.map((item) => item.id === vehicle.id ? { ...item, vehicle_category: (event.target.value || null) as Vehicle["vehicle_category"] } : item))}
                    className="mt-1 w-full rounded-lg border border-[#E5E5E5] px-3 py-2 text-sm text-[#28191A] disabled:bg-[#F5F5F5]">
                    <option value="">{language === "ru" ? "Выберите категорию" : language === "en" ? "Select category" : language === "fr" ? "Choisir une catégorie" : "Seleccionar categoría"}</option>
                    <option value="standard">{language === "ru" ? "Обычный автомобиль" : language === "en" ? "Standard car" : language === "fr" ? "Voiture standard" : "Vehículo estándar"}</option>
                    <option value="estate">{language === "ru" ? "Универсал" : language === "en" ? "Estate / station wagon" : language === "fr" ? "Break" : "Familiar"}</option>
                    <option value="minivan">{language === "ru" ? "Минивэн (6–8 мест)" : language === "en" ? "Minivan (6–8 seats)" : language === "fr" ? "Monospace (6–8 places)" : "Monovolumen (6–8 plazas)"}</option>
                    <option value="premium">{language === "ru" ? "Премиум (VTC)" : language === "en" ? "Premium (VTC)" : language === "fr" ? "Premium (VTC)" : "Premium (VTC)"}</option>
                    <option value="wheelchair_accessible">{language === "ru" ? "Для пассажира на коляске" : language === "en" ? "Wheelchair-accessible" : language === "fr" ? "Accessible en fauteuil" : "Adaptado para silla de ruedas"}</option>
                  </select>
                </label>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {([
                    ["passenger_capacity", t.passengers, 1, 8],
                    ["suitcase_capacity", t.suitcases, 0, 12],
                    ["hand_luggage_capacity", t.handLuggage, 0, 12],
                    ["extra_luggage_capacity", t.extraLuggage, 0, 12],
                  ] as const).map(([field, label, min, max]) => (
                    <label key={field} className="text-xs font-semibold text-[#625B5B]">
                      {label}
                      <input type="number" min={min} max={max} step="1" value={vehicle[field] ?? ""} disabled={vehicle.is_online || vehicle.is_available || saving === vehicle.id}
                        onChange={(event) => {
                          const raw = event.target.value;
                          const value = raw === "" ? null : Number(raw);
                          setVehicles((current) => current.map((item) => item.id === vehicle.id ? { ...item, [field]: value } : item));
                        }}
                        className="mt-1 w-full rounded-lg border border-[#E5E5E5] px-3 py-2 text-sm text-[#28191A] disabled:bg-[#F5F5F5]" />
                    </label>
                  ))}
                </div>
                <label className="mt-4 flex items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" checked={vehicle.accepts_pets} disabled={vehicle.is_online || vehicle.is_available || saving === vehicle.id}
                    onChange={(event) => setVehicles((current) => current.map((item) => item.id === vehicle.id ? { ...item, accepts_pets: event.target.checked } : item))} />
                  {t.pets}
                </label>
                <fieldset className="mt-3">
                  <legend className="text-xs font-semibold text-[#625B5B]">{t.childSeats}</legend>
                  <div className="mt-2 flex flex-wrap gap-4">
                    {([
                      ["infant", t.infantSeat],
                      ["child", t.childSeat],
                      ["booster", t.boosterSeat],
                    ] as const).map(([value, label]) => (
                      <label key={value} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={vehicle.child_seat_types.includes(value)} disabled={vehicle.is_online || vehicle.is_available || saving === vehicle.id}
                          onChange={(event) => setVehicles((current) => current.map((item) => item.id === vehicle.id ? {
                            ...item,
                            child_seat_types: event.target.checked ? [...item.child_seat_types, value] : item.child_seat_types.filter((seat) => seat !== value),
                          } : item))} />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="mt-4 rounded-xl border border-[#E5E5E5] p-3">
                  <legend className="px-1 text-xs font-extrabold">{language === "ru" ? "Специальное оснащение" : language === "en" ? "Special equipment" : language === "fr" ? "Équipements spéciaux" : "Equipamiento especial"}</legend>
                  {([
                    ["wheelchair_accessible",language === "ru" ? "Автомобиль адаптирован для инвалидной коляски" : language === "en" ? "Wheelchair-accessible vehicle" : language === "fr" ? "Véhicule accessible en fauteuil" : "Vehículo adaptado para silla de ruedas"],
                    ["wheelchair_ramp_or_lift",language === "ru" ? "Есть пандус или подъёмник" : language === "en" ? "Ramp or lift fitted" : language === "fr" ? "Rampe ou élévateur installé" : "Dispone de rampa o elevador"],
                    ["wheelchair_securement_space",language === "ru" ? "Есть крепления для фиксации коляски" : language === "en" ? "Wheelchair securement points" : language === "fr" ? "Fixations pour fauteuil" : "Anclajes para silla de ruedas"],
                    ["foldable_wheelchair_storage",language === "ru" ? "Можно разместить сложенную коляску" : language === "en" ? "Storage for folded wheelchair" : language === "fr" ? "Rangement pour fauteuil plié" : "Espacio para silla plegada"],
                  ] as const).map(([field,label]) => <label key={field} className="mt-2 flex items-start gap-2 text-sm"><input type="checkbox" checked={vehicle[field]} disabled={vehicle.is_online || vehicle.is_available || saving === vehicle.id} onChange={event => setVehicles(current => current.map(item => item.id === vehicle.id ? {...item,[field]:event.target.checked} : item))} className="mt-1 h-4 w-4 accent-[#AA151B]" /><span>{label}</span></label>)}
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {([
                      ["child_stroller_capacity",language === "ru" ? "Детские коляски" : language === "en" ? "Strollers" : language === "fr" ? "Poussettes" : "Carritos",4],
                      ["bicycle_capacity",language === "ru" ? "Велосипеды" : language === "en" ? "Bicycles" : language === "fr" ? "Vélos" : "Bicicletas",6],
                      ["sports_equipment_capacity",language === "ru" ? "Спорт. багаж" : language === "en" ? "Sports gear" : language === "fr" ? "Matériel sport" : "Equipo deportivo",8],
                    ] as const).map(([field,label,max]) => <label key={field} className="text-xs font-semibold">{label}<input type="number" min={0} max={max} step={1} value={vehicle[field]} disabled={vehicle.is_online || vehicle.is_available || saving === vehicle.id} onChange={event => {const value=Number(event.target.value);setVehicles(current=>current.map(item=>item.id===vehicle.id?{...item,[field]:Number.isInteger(value)?Math.max(0,Math.min(max,value)):0}:item));}} className="mt-1 w-full rounded-lg border border-[#E5E5E5] px-2 py-2 text-sm" /></label>)}
                  </div>
                </fieldset>

                {vehicle.equipment_verification_status === "pending" && <p className="mt-3 rounded-lg bg-[#FFF4C2] p-3 text-xs font-semibold text-[#80551b]">{language === "ru" ? "Спецоснащение ожидает отдельной проверки TAXIYA. Заказы с такими требованиями пока не поступают. Загрузите фото в разделе документов." : language === "en" ? "Special equipment is awaiting separate TAXIYA review. Trips requiring it are not offered yet. Upload photos in Driver documents." : language === "fr" ? "Les équipements spéciaux attendent une validation distincte de TAXIYA. Les courses correspondantes ne sont pas encore proposées. Ajoutez les photos dans Documents chauffeur." : "El equipamiento especial espera una revisión independiente de TAXIYA. Aún no se ofrecen viajes que lo requieran. Sube las fotos en Documentación del conductor."} <Link href="/driver/documents" className="underline">Documentos / Documents</Link></p>}
                {vehicle.equipment_verification_status === "verified" && <p className="mt-3 text-xs font-bold text-[#26734D]">{language === "ru" ? "Спецоснащение проверено и допущено TAXIYA." : language === "en" ? "Special equipment verified and approved by TAXIYA." : language === "fr" ? "Équipements spéciaux vérifiés et approuvés par TAXIYA." : "Equipamiento especial verificado y aprobado por TAXIYA."}</p>}
                {vehicle.equipment_verification_status === "rejected" && <p className="mt-3 text-xs font-semibold text-[#AA151B]">{language === "ru" ? "Спецоснащение отклонено. Исправьте данные и повторно отправьте фотографии." : language === "en" ? "Special equipment was rejected. Correct the details and resubmit the photos." : language === "fr" ? "Les équipements ont été refusés. Corrigez les informations et renvoyez les photos." : "El equipamiento fue rechazado. Corrige los datos y vuelve a enviar las fotos."} <Link href="/driver/documents" className="underline">Documentos / Documents</Link></p>}
                <button type="button" disabled={vehicle.is_online || vehicle.is_available || saving === vehicle.id}
                  onClick={() => void saveVehicleCapacity(vehicle)}
                  className="mt-4 rounded-xl border border-[#AA151B] px-4 py-2.5 text-sm font-extrabold text-[#AA151B] disabled:opacity-40">
                  {saving === vehicle.id ? t.saving : t.saveCapacity}
                </button>
              </div>

              {vehicle.verification_status === "approved" ? <>
                <p className={`mt-4 text-sm font-bold ${vehicle.is_online ? "text-[#AA151B]" : "text-[#625B5B]"}`}>{vehicle.is_online ? t.available : t.unavailable}</p>
                <button type="button" disabled={saving === vehicle.id} onClick={() => void toggleAvailability(vehicle)} className="mt-3 rounded-xl bg-[#AA151B] px-4 py-3 text-sm font-extrabold text-white transition hover:bg-[#870F16] disabled:opacity-60">{saving === vehicle.id ? t.saving : vehicle.is_online ? t.disable : t.enable}</button>
              </> : <p className="mt-4 text-sm text-[#80551b]">{statusLabel(vehicle.verification_status)}</p>}
            </article>)}
          </div>}
          <div className="mt-10 border-t border-[#E5E5E5] pt-7">
            <h2 className="text-xl font-black">{t.openRequests}</h2>
            {!loading && openTrips.length === 0 && <p className="mt-4 rounded-xl bg-[#F1BF00] p-5 text-sm text-[#625B5B]">{t.noOpenRequests}</p>}
            <div className="mt-4 space-y-4">
              {openTrips.map((trip) => {
                const matchingVehicle = vehicles.find((vehicle) => vehicle.id === trip.vehicle_id && vehicle.verification_status === "approved" && vehicle.is_online && vehicle.is_available);
                return <article key={trip.offer_id} className="rounded-2xl border border-[#E5E5E5] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="rounded-full bg-[#F1BF00] px-3 py-1 text-xs font-extrabold uppercase text-[#AA151B]">{trip.service_type === "taxi" ? t.taxi : t.vtc}</span>
                    <span className="text-xs font-semibold text-[#625B5B]">{new Date(trip.requested_at).toLocaleString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES")}</span>
                  </div>
                  <div className="mt-3 rounded-xl border border-[#F1BF00] bg-[#FFF9E5] px-4 py-3"><p className="text-xs font-extrabold uppercase text-[#625B5B]">{t.scheduledPickup}</p><p className="mt-1 text-base font-black text-[#AA151B]">{trip.scheduled_pickup_at ? new Date(trip.scheduled_pickup_at).toLocaleString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES", { dateStyle: "medium", timeStyle: "short" }) : t.asapPickup}</p></div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div><p className="text-xs font-bold uppercase text-[#625B5B]">{t.from}</p><p className="mt-1 text-sm font-semibold">{trip.pickup_address}</p></div>
                    <div><p className="text-xs font-bold uppercase text-[#625B5B]">{t.to}</p><p className="mt-1 text-sm font-semibold">{trip.destination_address}</p></div>
                  </div>
                  <div className="mt-4 rounded-xl bg-[#FFF9E5] p-4">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-[#625B5B]">{language === "ru" ? "Параметры заказа" : language === "fr" ? "Détails de la demande" : language === "en" ? "Ride requirements" : "Detalles del servicio"}</p>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                      <p><span className="font-semibold">{language === "ru" ? "Категория" : language === "en" ? "Category" : language === "fr" ? "Catégorie" : "Categoría"}:</span> {trip.vehicle_category === "standard" ? (language === "ru" ? "Обычный" : "Standard") : trip.vehicle_category === "estate" ? (language === "ru" ? "Универсал" : "Estate") : trip.vehicle_category === "minivan" ? "Minivan" : trip.vehicle_category === "premium" ? "Premium" : (language === "ru" ? "Для коляски" : "Wheelchair accessible")}</p>
                      <p><span className="font-semibold">{t.offerPassengers}:</span> {trip.passenger_count}</p>
                      <p><span className="font-semibold">{t.offerSuitcases}:</span> {trip.suitcase_count}</p>
                      <p><span className="font-semibold">{t.offerHandLuggage}:</span> {trip.hand_luggage_count}</p>
                      <p><span className="font-semibold">{t.offerExtraLuggage}:</span> {trip.extra_luggage_count}</p>
                      <p><span className="font-semibold">{t.offerPet}:</span> {trip.has_pet ? "✓" : "—"}</p>
                      <p><span className="font-semibold">{t.offerChildSeat}:</span> {trip.child_seat_type === "none" ? "—" : trip.child_seat_type === "infant" ? t.infantSeat : trip.child_seat_type === "child" ? t.childSeat : t.boosterSeat}</p>
                    </div>
                    {(trip.requires_wheelchair_access || trip.requires_foldable_wheelchair_storage || trip.requires_child_stroller || trip.requires_bicycle_transport || trip.requires_sports_equipment_transport) && <div className="mt-3 border-t border-[#E8D9D4] pt-3"><p className="text-xs font-extrabold uppercase text-[#AA151B]">{language === "ru" ? "Особые требования" : language === "en" ? "Special requirements" : language === "fr" ? "Besoins spécifiques" : "Necesidades especiales"}</p><ul className="mt-2 space-y-1 text-sm">{trip.requires_wheelchair_access && <li>♿ {language === "ru" ? "Доступ для пассажира на коляске" : language === "en" ? "Wheelchair-accessible passenger space" : language === "fr" ? "Accès passager en fauteuil" : "Acceso para pasajero en silla de ruedas"}</li>}{trip.requires_foldable_wheelchair_storage && <li>{language === "ru" ? "Хранение сложенной коляски" : language === "en" ? "Folded wheelchair storage" : language === "fr" ? "Rangement fauteuil plié" : "Espacio para silla plegada"}</li>}{trip.requires_child_stroller && <li>{language === "ru" ? "Детская коляска" : language === "en" ? "Child stroller" : language === "fr" ? "Poussette" : "Carrito infantil"}</li>}{trip.requires_bicycle_transport && <li>🚲 {language === "ru" ? "Велосипед" : language === "en" ? "Bicycle" : language === "fr" ? "Vélo" : "Bicicleta"}</li>}{trip.requires_sports_equipment_transport && <li>{language === "ru" ? "Спортивное снаряжение" : language === "en" ? "Sports equipment" : language === "fr" ? "Équipement sportif" : "Equipo deportivo"}</li>}</ul></div>}
                    {trip.special_requirements && <p className="mt-2 text-sm"><span className="font-semibold">{t.offerSpecial}:</span> {trip.special_requirements}</p>}
                  </div>
                  <p className="mt-4 text-xs font-semibold text-[#80551b]">{t.offerExpires} {new Date(trip.expires_at).toLocaleTimeString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES")}</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    {matchingVehicle ? <button type="button" disabled={saving !== null || trips.length > 0} onClick={() => void acceptTrip(trip)} className="rounded-xl bg-[#AA151B] px-4 py-3 text-sm font-extrabold text-white disabled:opacity-60">{saving === trip.trip_id ? t.accepting : t.accept}</button> : <p className="self-center text-xs text-[#625B5B]">{t.unavailable}</p>}
                    <button type="button" disabled={saving !== null} onClick={() => void declineTrip(trip)} className="rounded-xl border border-[#E5E5E5] px-4 py-3 text-sm font-bold text-[#625B5B] disabled:opacity-60">{t.decline}</button>
                  </div>
                </article>;
              })}
            </div>
          </div>
          <div className="mt-10 border-t border-[#E5E5E5] pt-7">
            <h2 className="text-xl font-black">{t.trips}</h2>
            <p className="mt-2 rounded-xl bg-[#F1BF00] px-4 py-3 text-xs font-semibold text-[#870F16]" role="status">{gpsMessage || t.gpsWaiting}</p>
            {!loading && trips.length === 0 && <p className="mt-4 rounded-xl bg-[#F1BF00] p-5 text-sm text-[#625B5B]">{t.noTrips}</p>}
            <div className="mt-4 space-y-4">
              {trips.map((trip) => <article key={trip.id} className="rounded-2xl border border-[#E5E5E5] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="rounded-full bg-[#F1BF00] px-3 py-1 text-xs font-extrabold uppercase text-[#AA151B]">{trip.service_type === "taxi" ? t.taxi : t.vtc}</span>
                  <span className="text-sm font-bold text-[#AA151B]">{tripStatus(trip.status)}</span>
                </div>
                <div className="mt-3 rounded-xl border border-[#F1BF00] bg-[#FFF9E5] px-4 py-3"><p className="text-xs font-extrabold uppercase text-[#625B5B]">{t.scheduledPickup}</p><p className="mt-1 text-base font-black text-[#AA151B]">{trip.scheduled_pickup_at ? new Date(trip.scheduled_pickup_at).toLocaleString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES", { dateStyle: "medium", timeStyle: "short" }) : t.asapPickup}</p></div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div><p className="text-xs font-bold uppercase text-[#625B5B]">{t.from}</p><p className="mt-1 text-sm font-semibold">{trip.pickup_address}</p></div>
                  <div><p className="text-xs font-bold uppercase text-[#625B5B]">{t.to}</p><p className="mt-1 text-sm font-semibold">{trip.destination_address}</p></div>
                </div>
                {trip.status === "driver_arriving" && !trip.driver_arrived_at
                  ? <button type="button" disabled={saving === trip.id} onClick={() => void markDriverArrived(trip)} className="mt-5 rounded-xl bg-[#AA151B] px-4 py-3 text-sm font-extrabold text-white disabled:opacity-60">{saving === trip.id ? t.saving : t.markArrived}</button>
                  : <button type="button" disabled={saving === trip.id || (trip.status === "driver_arriving" && !trip.passenger_boarding_confirmed_at)} onClick={() => void advanceTrip(trip)} className="mt-5 rounded-xl bg-[#AA151B] px-4 py-3 text-sm font-extrabold text-white disabled:opacity-60">{saving === trip.id ? t.saving : trip.status === "accepted" ? t.go : trip.status === "driver_arriving" ? t.start : t.complete}</button>}
                {trip.status === "driver_arriving" && trip.driver_arrived_at && <p className="mt-3 rounded-xl bg-[#FFF4C2] p-3 text-sm font-semibold text-[#80551b]">{trip.passenger_boarding_confirmed_at ? t.passengerBoarded : t.waitingPassenger}{ " · " + t.waitTime + ": " + Math.floor((trip.waiting_duration_seconds ?? Math.max(0,Math.floor((Date.now()-new Date(trip.driver_arrived_at!).getTime())/1000)))/60) + " min " + ((trip.waiting_duration_seconds ?? Math.max(0,Math.floor((Date.now()-new Date(trip.driver_arrived_at!).getTime())/1000)))%60) + " s"}</p>}
              </article>)}
            </div>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-5">
            <Link href="/" className="text-sm font-bold text-[#AA151B] hover:underline">← {t.back}</Link>
            <Link href="/trips" className="text-sm font-bold text-[#AA151B] hover:underline">{language === "ru" ? "Мои поездки" : language === "fr" ? "Mes trajets" : language === "en" ? "My rides" : "Mis viajes"}</Link>
            <Link href="/driver/documents" className="text-sm font-bold text-[#AA151B] hover:underline">{language === "ru" ? "Документы" : language === "fr" ? "Documents" : language === "en" ? "Documents" : "Documentos"}</Link>
          </div>
        </section>
      </div>
    </main>
  );
}

"use client";

import { getTaxiyaSession } from "@/lib/taxiya-session";

import Link from "next/link";
import SpainMap from "../components/SpainMap";
import { useTaxiyaLanguage } from "@/lib/use-taxiya-language";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type TripAct = {
  snapshot: { requested_at: string; accepted_at: string | null; driver_arrived_at: string | null; passenger_boarding_confirmed_at: string | null; waiting_duration_seconds: number | null; trip_started_at: string | null; completed_at: string; pickup_address: string; destination_address: string; final_fare_cents: number; service_type: "taxi" | "vtc"; currency: string };
  content_sha256: string;
  driver_confirmed_at: string;
  passenger_confirmed_at: string | null;
};
type Trip = {
  trip_completion_acts?: TripAct | TripAct[] | null;
  id: string;
  service_type: "taxi" | "vtc";
  scheduled_pickup_at: string | null;
  pickup_address: string;
  destination_address: string;
  status: string;
  requested_at: string;
  driver_latitude: number | null;
  driver_longitude: number | null;
  driver_location_updated_at: string | null;
  final_fare_cents: number | null;
  fare_source: string | null;
  meter_final_fare_cents: number | null;
  meter_verified_at: string | null;
  driver_arrived_at: string | null;
  driver_arrival_accuracy_m: number | null;
  passenger_boarding_confirmed_at: string | null;
  waiting_duration_seconds: number | null;
  payment_status?: string | null;
};

const words = {
  es: { title: "Mis viajes", subtitle: "Consulta tus solicitudes y su estado.", back: "Volver", refresh: "Actualizar", loading: "Cargando viajes…", empty: "Todavía no tienes viajes solicitados.", login: "Inicia sesión para consultar tus viajes.", error: "No se pudieron cargar los viajes. Comprueba tu conexión e inténtalo de nuevo.", requested: "Buscando conductor", cancel: "Cancelar solicitud", cancelling: "Cancelando…", cancelError: "No se pudo cancelar. El conductor puede haber aceptado ya.", cancelFee: "Si el conductor ya aceptó, se cobrarán 5 € por cancelación.", cancelConfirm: "¿Confirmas que quieres cancelar este viaje? Si el conductor ya lo aceptó y la tarifa está activada, se pueden cobrar 5 €. ", feeCharged: "Viaje cancelado. Se han cobrado 5 € de gastos de cancelación.", accepted: "Viaje aceptado", driver_arriving: "Conductor en camino", in_progress: "En curso", completed: "Completado", cancelled: "Cancelado", taxi: "Taxi", vtc: "VTC", driverLocation: "Ubicación del conductor", openMap: "Ver en el mapa", gpsPending: "Esperando la ubicación GPS del conductor…", driverArrived: "El conductor ha llegado al punto de recogida.", confirmBoarding: "Confirmar que he subido al vehículo", boardingConfirming: "Confirmando…", boardingConfirmed: "Embarque confirmado", waitingTime: "Tiempo de espera registrado", fare: "Importe final", taxiMeterFare: "Importe final confirmado por taxímetro", taxiMeterPending: "El importe final se confirmará con la lectura verificada del taxímetro.", pay: "Pagar viaje", paying: "Abriendo pago…", paid: "Pagado", paymentError: "No se pudo iniciar el pago. Inténtalo de nuevo.", rateTitle: "Valora al conductor", rateHint: "Tu opinión ayuda a mejorar el servicio.", stars: "Puntuación", comment: "Comentario (opcional)", submitRating: "Enviar valoración", ratingSaving: "Enviando…", ratingSaved: "Gracias por valorar tu viaje.", alreadyRated: "Ya has valorado este viaje.", actTitle: "Acta electrónica del viaje", actDriverSigned: "Confirmada por el conductor", actPassengerSign: "Confirmar recepción del acta", actPassengerSigned: "Acta confirmada por ambas partes", actHash: "Huella digital SHA-256", tripStartLabel: "Inicio del trayecto", actRoute: "Ruta", actFare: "Importe final", actWaiting: "Pendiente de tu confirmación", actError: "No se pudo confirmar el acta.", scheduledPickup: "Hora de recogida", asapPickup: "Lo antes posible", actConfirming: "Confirmando…", ratingError: "No se pudo enviar la valoración. Inténtalo de nuevo." },
  en: { title: "My rides", subtitle: "View your ride requests and their status.", back: "Back", refresh: "Refresh", loading: "Loading rides…", empty: "You haven't requested any rides yet.", login: "Sign in to view your rides.", error: "Could not load rides. Check your connection and try again.", requested: "Finding a driver", cancel: "Cancel request", cancelling: "Cancelling…", cancelError: "Could not cancel. The driver may have accepted already.", cancelFee: "If the driver has accepted, a €5 cancellation fee will be charged.", cancelConfirm: "Do you want to cancel this ride? If the driver has accepted and the fee is enabled, €5 may be charged.", feeCharged: "Ride cancelled. The €5 cancellation fee has been charged.", accepted: "Ride accepted", driver_arriving: "Driver on the way", in_progress: "In progress", completed: "Completed", cancelled: "Cancelled", taxi: "Taxi", vtc: "VTC", driverLocation: "Driver location", openMap: "View on map", gpsPending: "Waiting for the driver GPS location…", driverArrived: "The driver has arrived at the pickup point.", confirmBoarding: "Confirm that I am in the vehicle", boardingConfirming: "Confirming…", boardingConfirmed: "Boarding confirmed", waitingTime: "Recorded waiting time", fare: "Final fare", taxiMeterFare: "Final amount verified by taximeter", taxiMeterPending: "The final amount will be confirmed from the verified taximeter reading.", pay: "Pay for ride", paying: "Opening payment…", paid: "Paid", paymentError: "Could not start payment. Please try again.", rateTitle: "Rate your driver", rateHint: "Your feedback helps improve the service.", stars: "Rating", comment: "Comment (optional)", submitRating: "Submit rating", ratingSaving: "Sending…", ratingSaved: "Thank you for rating your ride.", alreadyRated: "You have already rated this ride.", actTitle: "Electronic trip record", actDriverSigned: "Confirmed by driver", actPassengerSign: "Confirm receipt of trip record", actPassengerSigned: "Confirmed by both parties", actHash: "SHA-256 digital fingerprint", tripStartLabel: "Trip start", actRoute: "Route", actFare: "Final fare", actWaiting: "Awaiting your confirmation", actError: "Could not confirm the trip record.", scheduledPickup: "Pickup time", asapPickup: "As soon as possible", actConfirming: "Confirming…", ratingError: "Could not submit your rating. Please try again." },
  ru: { title: "Мои поездки", subtitle: "Здесь отображаются ваши заявки и их статус.", back: "На главную", refresh: "Обновить", loading: "Загружаем поездки…", empty: "У вас пока нет заказанных поездок.", login: "Войдите, чтобы посмотреть свои поездки.", error: "Не удалось загрузить поездки. Проверьте соединение и попробуйте ещё раз.", requested: "Ищем водителя", cancel: "Отменить заказ", cancelling: "Отменяем…", cancelError: "Не удалось отменить. Возможно, водитель уже принял заказ.", cancelFee: "Если водитель уже принял заказ, при отмене спишется 5 €.", cancelConfirm: "Подтверждаете отмену поездки? Если водитель уже принял заказ и сбор включён, могут списать 5 €.", feeCharged: "Заказ отменён. Списано 5 € за отмену.", accepted: "Поездка принята", driver_arriving: "Водитель едет к вам", in_progress: "В пути", completed: "Завершена", cancelled: "Отменена", taxi: "Такси", vtc: "VTC", driverLocation: "Местоположение водителя", openMap: "Открыть карту", gpsPending: "Ожидаем GPS-координаты водителя…", driverArrived: "Водитель прибыл к месту посадки.", confirmBoarding: "Подтвердить, что я сел(а) в автомобиль", boardingConfirming: "Подтверждаем…", boardingConfirmed: "Посадка подтверждена", waitingTime: "Зафиксированное время ожидания", fare: "Итоговая стоимость", taxiMeterFare: "Итог по подтверждённому таксометру", taxiMeterPending: "Итоговая сумма будет подтверждена проверенным показанием таксометра.", pay: "Оплатить поездку", paying: "Открываем оплату…", paid: "Оплачено", paymentError: "Не удалось начать оплату. Попробуйте ещё раз.", rateTitle: "Оценить водителя", rateHint: "Ваша оценка помогает улучшать сервис.", stars: "Оценка", comment: "Комментарий (необязательно)", submitRating: "Отправить оценку", ratingSaving: "Отправляем…", ratingSaved: "Спасибо за оценку поездки.", alreadyRated: "Вы уже оценили эту поездку.", actTitle: "Электронный акт поездки", actDriverSigned: "Подтверждён водителем", actPassengerSign: "Подтвердить получение акта", actPassengerSigned: "Акт подтверждён обеими сторонами", actHash: "Цифровой отпечаток SHA-256", tripStartLabel: "Начало поездки", actRoute: "Маршрут", actFare: "Итоговая стоимость", actWaiting: "Ожидает вашего подтверждения", actError: "Не удалось подтвердить акт.", scheduledPickup: "Время подачи", asapPickup: "Как можно скорее", actConfirming: "Подтверждаем…", ratingError: "Не удалось отправить оценку. Попробуйте ещё раз." },
  fr: { title: "Mes trajets", subtitle: "Consultez vos demandes et leur statut.", back: "Retour", refresh: "Actualiser", loading: "Chargement…", empty: "Vous n'avez pas encore demandé de trajet.", login: "Connectez-vous pour consulter vos trajets.", error: "Impossible de charger les trajets. Vérifiez votre connexion et réessayez.", requested: "Recherche d'un chauffeur", cancel: "Annuler la demande", cancelling: "Annulation…", cancelError: "Impossible d’annuler. Le chauffeur a peut-être déjà accepté.", cancelFee: "Si le chauffeur a accepté, des frais d’annulation de 5 € seront facturés.", cancelConfirm: "Confirmez-vous l’annulation ? Si le chauffeur a accepté et que les frais sont activés, 5 € peuvent être facturés.", feeCharged: "Trajet annulé. Les frais d’annulation de 5 € ont été facturés.", accepted: "Trajet accepté", driver_arriving: "Chauffeur en route", in_progress: "En cours", completed: "Terminé", cancelled: "Annulé", taxi: "Taxi", vtc: "VTC", driverLocation: "Position du chauffeur", openMap: "Voir sur la carte", gpsPending: "En attente de la position GPS du chauffeur…", driverArrived: "Le chauffeur est arrivé au point de prise en charge.", confirmBoarding: "Confirmer que je suis dans le véhicule", boardingConfirming: "Confirmation…", boardingConfirmed: "Embarquement confirmé", waitingTime: "Temps d’attente enregistré", fare: "Montant final", taxiMeterFare: "Montant final vérifié par le taximètre", taxiMeterPending: "Le montant final sera confirmé par la lecture vérifiée du taximètre.", pay: "Payer le trajet", paying: "Ouverture du paiement…", paid: "Payé", paymentError: "Impossible de démarrer le paiement. Réessayez.", rateTitle: "Évaluer le chauffeur", rateHint: "Votre avis nous aide à améliorer le service.", stars: "Note", comment: "Commentaire (facultatif)", submitRating: "Envoyer l’avis", ratingSaving: "Envoi…", ratingSaved: "Merci d’avoir évalué votre trajet.", alreadyRated: "Vous avez déjà évalué ce trajet.", actTitle: "Procès-verbal électronique du trajet", actDriverSigned: "Confirmé par le chauffeur", actPassengerSign: "Confirmer la réception du procès-verbal", actPassengerSigned: "Document confirmé par les deux parties", actHash: "Empreinte numérique SHA-256", tripStartLabel: "Début du trajet", actRoute: "Itinéraire", actFare: "Montant final", actWaiting: "En attente de votre confirmation", actError: "Impossible de confirmer le document.", scheduledPickup: "Heure de prise en charge", asapPickup: "Dès que possible", actConfirming: "Confirmation…", ratingError: "Impossible d’envoyer votre avis. Réessayez." },
} as const;

type Language = keyof typeof words;

export default function TripsPage() {
  const [language, setLanguage] = useTaxiyaLanguage();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [paymentBusy, setPaymentBusy] = useState<string | null>(null);
  const [cancelBusy, setCancelBusy] = useState<string | null>(null);
  const [boardingBusy, setBoardingBusy] = useState<string | null>(null);
  const [actBusy, setActBusy] = useState<string | null>(null);
  const [ratedTrips, setRatedTrips] = useState<Set<string>>(() => new Set());
  const [ratingBusy, setRatingBusy] = useState<string | null>(null);
  const [ratingDrafts, setRatingDrafts] = useState<Record<string, number>>({});
  const [ratingNotice, setRatingNotice] = useState<Record<string, string>>({});
  const t = words[language];
  const cancellationFeeEnabled = process.env.NEXT_PUBLIC_CANCELLATION_FEE_ENABLED === "true";

  const loadTrips = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setMessage("");
    try {
      const session = await getTaxiyaSession();
      if (!session) { setMessage(t.login); setTrips([]); return; }
      const url = "/api/supabase";
          if (!url) throw new Error(t.error);
      const query = new URLSearchParams({
        select: "id,service_type,scheduled_pickup_at,pickup_address,destination_address,status,requested_at,driver_latitude,driver_longitude,driver_location_updated_at,final_fare_cents,fare_source,meter_final_fare_cents,meter_verified_at,driver_arrived_at,driver_arrival_accuracy_m,passenger_boarding_confirmed_at,waiting_duration_seconds,trip_completion_acts(snapshot,content_sha256,driver_confirmed_at,passenger_confirmed_at)",
        passenger_id: "eq." + session.user_id,
        order: "requested_at.desc",
        limit: "50",
      });
      const response = await fetch("/api/supabase/rest/v1/trips?" + query.toString(), {
        cache: "no-store",
      });
      if (!response.ok) throw new Error(t.error);
      const loadedTrips = await response.json() as Trip[];
      if (loadedTrips.length > 0) {
        const tripIds = "in.(" + loadedTrips.map((trip) => trip.id).join(",") + ")";
        const [paymentResponse, ratingResponse] = await Promise.all([
          fetch("/api/supabase/rest/v1/trip_payments?" + new URLSearchParams({
            select: "trip_id,payment_status", passenger_id: "eq." + session.user_id, trip_id: tripIds,
          }).toString(), { cache: "no-store" }),
          fetch("/api/supabase/rest/v1/trip_ratings?" + new URLSearchParams({
            select: "trip_id,stars", passenger_id: "eq." + session.user_id, trip_id: tripIds,
          }).toString(), { cache: "no-store" }),
        ]);
        if (!paymentResponse.ok || !ratingResponse.ok) throw new Error(t.error);
        const payments = await paymentResponse.json() as Array<{ trip_id: string; payment_status: string }>;
        const ratings = await ratingResponse.json() as Array<{ trip_id: string; stars: number }>;
        const paymentByTrip = new Map(payments.map((payment) => [payment.trip_id, payment.payment_status]));
        setRatedTrips(new Set(ratings.map((rating) => rating.trip_id)));
        setTrips(loadedTrips.map((trip) => ({ ...trip, payment_status: paymentByTrip.get(trip.id) || null })));
      } else {
        setRatedTrips(new Set());
        setTrips([]);
      }
    } catch {
      setMessage(t.error);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void Promise.resolve().then(() => loadTrips());
    // Keep passenger status and driver GPS fresh while the trip screen is open.
    const refresh = () => {
      if (document.visibilityState === "visible") void loadTrips(false);
    };
    const interval = window.setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [loadTrips]);


  async function confirmTripAct(trip: Trip) {
    const act = Array.isArray(trip.trip_completion_acts) ? trip.trip_completion_acts[0] : trip.trip_completion_acts;
    if (!act || act.passenger_confirmed_at) return;
    const session = await getTaxiyaSession();
    if (!session) { setMessage(t.login); return; }
    setActBusy(trip.id); setMessage("");
    try {
      const response = await fetch("/api/supabase/rest/v1/rpc/confirm_trip_completion_act", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ p_trip_id: trip.id }),
      });
      const result = response.ok ? await response.json().catch(() => null) : null;
      if (!response.ok || typeof result !== "string") {
        const detail = result && typeof result === "object" && "message" in result ? String((result as {message: unknown}).message) : "";
        throw new Error(detail || t.actError);
      }
      await loadTrips(false);
    } catch (error) { setMessage(error instanceof Error ? error.message : t.actError); }
    finally { setActBusy(null); }
  }

  async function confirmBoarding(trip: Trip) {
    if (trip.status !== "driver_arriving" || !trip.driver_arrived_at || trip.passenger_boarding_confirmed_at) return;
    const session = await getTaxiyaSession();
    if (!session) { setMessage(t.login); return; }
    setMessage("");
    setBoardingBusy(trip.id);
    try {
      const response = await fetch("/api/supabase/rest/v1/rpc/confirm_passenger_boarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ p_trip_id: trip.id }),
      });
      const result = response.ok ? await response.json().catch(() => null) : null;
      if (!response.ok || typeof result !== "string") {
        const detail = result && typeof result === "object" && "message" in result ? String((result as {message: unknown}).message) : "";
        throw new Error(detail || t.error);
      }
      await loadTrips(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t.error);
    } finally { setBoardingBusy(null); }
  }

  async function cancelTrip(trip: Trip) {
    const session = await getTaxiyaSession();
    if (!session) { setMessage(t.login); return; }
    if (!window.confirm(t.cancelConfirm)) return;
    setCancelBusy(trip.id);
    setMessage("");
    try {
      const url = "/api/supabase";
          if (!url) throw new Error(t.cancelError);
      const response = await fetch("/api/trips/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trip_id: trip.id, confirm_fee: true }),
      });
      const result = await response.json() as { cancelled?: boolean; fee_charged?: boolean; error?: string };
      if (!response.ok || !result.cancelled) throw new Error(result.error || t.cancelError);
      await loadTrips(false);
      if (result.fee_charged) setMessage(t.feeCharged);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t.cancelError);
    } finally {
      setCancelBusy(null);
    }
  }

  async function submitRating(event: FormEvent<HTMLFormElement>, trip: Trip) {
    event.preventDefault();
    if (ratingBusy || ratedTrips.has(trip.id)) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const session = await getTaxiyaSession();
    if (!session) { setMessage(t.login); return; }
    const stars = Number(data.get("stars"));
    const comment = String(data.get("comment") || "").trim();
    if (!Number.isInteger(stars) || stars < 1 || stars > 5 || comment.length > 1000) {
      setRatingNotice((current) => ({ ...current, [trip.id]: t.ratingError }));
      return;
    }
    const url = "/api/supabase";
      if (!url) { setRatingNotice((current) => ({ ...current, [trip.id]: t.ratingError })); return; }
    setRatingBusy(trip.id);
    setRatingNotice((current) => ({ ...current, [trip.id]: "" }));
    try {
      const response = await fetch("/api/supabase/rest/v1/trip_ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ trip_id: trip.id, stars, comment: comment || null }),
        cache: "no-store",
      });
      if (!response.ok) throw new Error(t.ratingError);
      setRatedTrips((current) => new Set([...current, trip.id]));
      setRatingNotice((current) => ({ ...current, [trip.id]: t.ratingSaved }));
      form.reset();
    } catch (error) {
      setRatingNotice((current) => ({ ...current, [trip.id]: error instanceof Error ? error.message : t.ratingError }));
    } finally { setRatingBusy(null); }
  }

  async function payTrip(trip: Trip) {
    const session = await getTaxiyaSession();
    if (!session) { setMessage(t.login); return; }
    setPaymentBusy(trip.id);
    setMessage("");
    try {
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", },
        body: JSON.stringify({ trip_id: trip.id }),
      });
      const result = await response.json() as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error || t.paymentError);
      window.location.assign(result.url);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t.paymentError);
      setPaymentBusy(null);
    }
  }

  useEffect(() => {
    const hasActiveTrip = trips.some((trip) => ["requested", "accepted", "driver_arriving", "in_progress"].includes(trip.status) || (trip.status === "completed" && trip.payment_status !== "paid"));
    if (!hasActiveTrip) return;
    const timer = window.setInterval(() => { void loadTrips(false); }, 5000);
    return () => window.clearInterval(timer);
  }, [trips, loadTrips]);

  return (
    <main className="min-h-screen bg-white px-5 py-8 text-[#28191A] sm:py-14">
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-10 h-2 bg-[linear-gradient(to_right,#AA151B_0%,#AA151B_33.33%,#F1BF00_33.33%,#F1BF00_66.66%,#AA151B_66.66%,#AA151B_100%)]" />
      <div className="mx-auto max-w-3xl">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="text-lg font-black tracking-[0.17em] text-[#AA151B]">TAXIYA.ES</Link>
          <div className="flex items-center gap-1 rounded-full border border-[#E5E5E5] bg-white p-1">
            {(["es", "en", "ru", "fr"] as const).map((code) => <button key={code} type="button" onClick={() => setLanguage(code)} className={`rounded-full px-3 py-2 text-xs font-extrabold uppercase ${language === code ? "bg-[#AA151B] text-white" : "text-[#625B5B]"}`}>{code}</button>)}
          </div>
        </header>
        <section className="rounded-[2rem] border border-[#E5E5E5] bg-white p-6 shadow-[0_24px_70px_-35px_rgba(135,15,22,0.16)] sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><h1 className="text-3xl font-black tracking-tight">{t.title}</h1><p className="mt-2 text-sm text-[#625B5B]">{t.subtitle}</p></div>
            <button type="button" onClick={() => void loadTrips()} disabled={loading} className="rounded-xl border border-[#E5E5E5] px-4 py-2.5 text-sm font-bold text-[#AA151B] disabled:opacity-50">{t.refresh}</button>
          </div>
          {loading && <p className="mt-8 text-sm text-[#625B5B]">{t.loading}</p>}
          {!loading && message && <p role="status" className="mt-8 rounded-xl bg-[#fff4e5] p-4 text-sm leading-6 text-[#80551b]">{message}</p>}
          {!loading && !message && trips.length === 0 && <p className="mt-8 rounded-xl bg-[#F1BF00] p-5 text-sm text-[#625B5B]">{t.empty}</p>}
          {!loading && !message && trips.length > 0 && <div className="mt-7 space-y-4">
            {trips.map((trip) => <article key={trip.id} className="rounded-2xl border border-[#E5E5E5] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="rounded-full bg-[#F1BF00] px-3 py-1 text-xs font-extrabold uppercase text-[#AA151B]">{trip.service_type === "taxi" ? t.taxi : t.vtc}</span>
                <span className="text-xs font-bold text-[#625B5B]">{t[trip.status as keyof typeof t] || trip.status}</span>
              </div>
              <div className="mt-3 rounded-xl border border-[#F1BF00] bg-[#FFF9E5] px-4 py-3"><p className="text-xs font-extrabold uppercase text-[#625B5B]">{t.scheduledPickup}</p><p className="mt-1 text-base font-black text-[#AA151B]">{trip.scheduled_pickup_at ? new Date(trip.scheduled_pickup_at).toLocaleString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES", { dateStyle: "medium", timeStyle: "short" }) : t.asapPickup}</p></div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div><p className="text-xs font-bold uppercase tracking-wide text-[#625B5B]">{language === "ru" ? "Откуда" : language === "fr" ? "Départ" : language === "en" ? "Pickup" : "Recogida"}</p><p className="mt-1 text-sm font-semibold">{trip.pickup_address}</p></div>
                <div><p className="text-xs font-bold uppercase tracking-wide text-[#625B5B]">{language === "ru" ? "Куда" : language === "fr" ? "Destination" : language === "en" ? "Destination" : "Destino"}</p><p className="mt-1 text-sm font-semibold">{trip.destination_address}</p></div>
              </div>
              <p className="mt-4 text-xs text-[#625B5B]">{new Date(trip.requested_at).toLocaleString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES")}</p>
              {["requested", "accepted", "driver_arriving"].includes(trip.status) && !trip.passenger_boarding_confirmed_at && <div className="mt-4">{cancellationFeeEnabled && <p className="mb-2 text-xs leading-5 text-[#80551b]">{t.cancelFee}</p>}<div className="flex justify-end"><button type="button" disabled={cancelBusy === trip.id} onClick={() => void cancelTrip(trip)} className="rounded-xl border border-[#E5E5E5] px-4 py-2.5 text-sm font-bold text-[#AA151B] disabled:opacity-50">{cancelBusy === trip.id ? t.cancelling : t.cancel}</button></div></div>}
              {trip.status === "completed" && (() => {
                const act = Array.isArray(trip.trip_completion_acts) ? trip.trip_completion_acts[0] : trip.trip_completion_acts;
                if (!act) return null;
                const snapshot = act.snapshot;
                const locale = language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES";
                const date = (value: string | null) => value ? new Date(value).toLocaleString(locale) : "—";
                return <section className="mt-4 rounded-xl border border-[#D9CBA0] bg-[#FFF9E5] p-4">
                  <h3 className="font-extrabold text-[#870F16]">{t.actTitle}</h3>
                  <p className="mt-2 text-sm font-bold text-[#26734D]">{t.actDriverSigned}: {date(act.driver_confirmed_at)}</p>
                  <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                    <div><dt className="font-bold text-[#625B5B]">{t.requested}</dt><dd>{date(snapshot.requested_at)}</dd></div>
                    <div><dt className="font-bold text-[#625B5B]">{t.accepted}</dt><dd>{date(snapshot.accepted_at)}</dd></div>
                    <div><dt className="font-bold text-[#625B5B]">{t.driverArrived}</dt><dd>{date(snapshot.driver_arrived_at)}</dd></div>
                    <div><dt className="font-bold text-[#625B5B]">{t.boardingConfirmed}</dt><dd>{date(snapshot.passenger_boarding_confirmed_at)}</dd></div>
                    <div><dt className="font-bold text-[#625B5B]">{t.tripStartLabel}</dt><dd>{date(snapshot.trip_started_at)}</dd></div>
                    <div><dt className="font-bold text-[#625B5B]">{t.completed}</dt><dd>{date(snapshot.completed_at)}</dd></div>
                  </dl>
                  <p className="mt-3 text-xs font-bold">{t.actRoute}: {snapshot.pickup_address} → {snapshot.destination_address}</p>
                  <p className="mt-1 text-xs font-bold">{t.actFare}: {(snapshot.final_fare_cents/100).toLocaleString(locale,{style:"currency",currency:snapshot.currency || "EUR"})}</p>
                  <p className="mt-3 break-all text-[10px] text-[#625B5B]">{t.actHash}: {act.content_sha256}</p>
                  {act.passenger_confirmed_at
                    ? <p className="mt-3 text-sm font-extrabold text-[#26734D]">{t.actPassengerSigned}: {date(act.passenger_confirmed_at)}</p>
                    : <div className="mt-3"><p className="text-xs text-[#625B5B]">{t.actWaiting}</p><button type="button" disabled={actBusy === trip.id} onClick={() => void confirmTripAct(trip)} className="mt-2 rounded-xl bg-[#AA151B] px-4 py-3 text-sm font-extrabold text-white disabled:opacity-60">{actBusy === trip.id ? t.actConfirming : t.actPassengerSign}</button></div>}
                </section>;
              })()}
              {trip.status === "completed" && <div className="mt-4 rounded-xl border border-[#E5E5E5] p-4">
                <h3 className="font-extrabold">{t.rateTitle}</h3>
                {ratedTrips.has(trip.id) ? <p className="mt-2 text-sm text-[#26734D]">{t.alreadyRated}</p> : <form className="mt-3 space-y-3" onSubmit={(event) => void submitRating(event, trip)}>
                  <p className="text-xs text-[#625B5B]">{t.rateHint}</p>
                  <fieldset>
                    <legend className="text-sm font-bold">{t.stars}</legend>
                    <input type="hidden" name="stars" value={ratingDrafts[trip.id] ?? 5} />
                    <div className="mt-1 flex items-center gap-1" role="radiogroup" aria-label={t.stars}>
                      {[1,2,3,4,5].map((value) => <button key={value} type="button" role="radio" aria-checked={(ratingDrafts[trip.id] ?? 5) === value} aria-label={value + " / 5"} onClick={() => setRatingDrafts((current) => ({ ...current, [trip.id]: value }))} className="rounded-lg px-1 text-3xl leading-none text-[#AA151B] focus:outline-none focus:ring-2 focus:ring-[#AA151B]">{value <= (ratingDrafts[trip.id] ?? 5) ? "★" : "☆"}</button>)}
                    </div>
                  </fieldset>
                  <label className="block text-sm font-bold">{t.comment}
                    <textarea name="comment" maxLength={1000} rows={2} className="mt-1 w-full rounded-xl border border-[#E5E5E5] bg-white px-3 py-2.5 text-sm font-normal" />
                  </label>
                  {ratingNotice[trip.id] && <p role="status" className="text-sm text-[#625B5B]">{ratingNotice[trip.id]}</p>}
                  <div className="flex justify-end"><button type="submit" disabled={ratingBusy === trip.id} className="rounded-xl bg-[#AA151B] px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-60">{ratingBusy === trip.id ? t.ratingSaving : t.submitRating}</button></div>
                </form>}
                {ratingNotice[trip.id] && ratedTrips.has(trip.id) && <p role="status" className="mt-2 text-sm text-[#26734D]">{ratingNotice[trip.id]}</p>}
              </div>}
              {trip.status === "driver_arriving" && trip.driver_arrived_at && <div className="mt-4 rounded-xl border border-[#E5E5E5] bg-[#FFF9E5] p-4">
                <p className="text-sm font-extrabold text-[#870F16]">{t.driverArrived}</p>
                <p className="mt-1 text-xs text-[#625B5B]">{new Date(trip.driver_arrived_at).toLocaleTimeString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES")}</p>
                {trip.passenger_boarding_confirmed_at
                  ? <p className="mt-3 text-sm font-bold text-[#26734D]">{t.boardingConfirmed}{trip.waiting_duration_seconds !== null ? " · " + t.waitingTime + ": " + Math.floor(trip.waiting_duration_seconds/60) + " min " + (trip.waiting_duration_seconds%60) + " s" : ""}</p>
                  : <><p className="mt-2 text-xs text-[#625B5B]">{t.waitingTime}: {Math.floor(Math.max(0,Math.floor((Date.now()-new Date(trip.driver_arrived_at).getTime())/1000))/60)} min {Math.max(0,Math.floor((Date.now()-new Date(trip.driver_arrived_at).getTime())/1000))%60} s</p><button type="button" disabled={boardingBusy === trip.id} onClick={() => void confirmBoarding(trip)} className="mt-3 rounded-xl bg-[#AA151B] px-4 py-3 text-sm font-extrabold text-white disabled:opacity-60">{boardingBusy === trip.id ? t.boardingConfirming : t.confirmBoarding}</button></>}
              </div>}
              {trip.service_type === "taxi" && trip.status !== "completed" && <p className="mt-4 rounded-xl border border-[#E5E5E5] p-3 text-sm text-[#625B5B]">{t.taxiMeterPending}</p>}
              {trip.status === "completed" && trip.final_fare_cents !== null && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F1BF00] p-4">
                <div><p className="text-xs font-bold uppercase text-[#625B5B]">{trip.service_type === "taxi" && trip.fare_source === "verified_taximeter" && trip.meter_final_fare_cents === trip.final_fare_cents && trip.meter_verified_at ? t.taxiMeterFare : t.fare}</p><p className="mt-1 text-lg font-black">{(trip.final_fare_cents / 100).toLocaleString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES", { style: "currency", currency: "EUR" })}</p></div>
                {trip.payment_status === "paid"
                  ? <span className="text-sm font-extrabold text-[#AA151B]">{t.paid}</span>
                  : <button type="button" disabled={paymentBusy === trip.id} onClick={() => void payTrip(trip)} className="rounded-xl bg-[#AA151B] px-4 py-3 text-sm font-extrabold text-white disabled:opacity-60">{paymentBusy === trip.id ? t.paying : t.pay}</button>}
              </div>}
              {["accepted", "driver_arriving", "in_progress"].includes(trip.status) && <div className="mt-4 rounded-xl bg-[#F1BF00] p-4">
                <p className="text-xs font-extrabold uppercase tracking-wide text-[#870F16]">{t.driverLocation}</p>
                {trip.driver_latitude !== null && trip.driver_longitude !== null ? <>
                  <div className="mt-3">
                    <SpainMap
                      language={language}
                      pickup={{ latitude: trip.driver_latitude, longitude: trip.driver_longitude }}
                      pickupLabel={t.driverLocation}
                      title={"TAXIYA · " + t.driverLocation}
                      showCities={false}
                      showVehicleCount={false}
                    />
                  </div>
                  {trip.driver_location_updated_at && <p className="mt-1 text-xs text-[#625B5B]">{new Date(trip.driver_location_updated_at).toLocaleTimeString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES")}</p>}
                </> : <p className="mt-2 text-sm text-[#625B5B]">{t.gpsPending}</p>}
              </div>}
            </article>)}
          </div>}
          <Link href="/" className="mt-8 inline-block text-sm font-bold text-[#AA151B] hover:underline">← {t.back}</Link>
        </section>
      </div>
    </main>
  );
}

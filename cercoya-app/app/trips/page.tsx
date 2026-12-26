"use client";

import { friendlyError } from "@/lib/friendly-error";
import TaxiyaShell from "../components/TaxiyaShell";
import { getTaxiyaSession } from "@/lib/taxiya-session";

import Link from "next/link";
import ActiveTripHero from "./ActiveTripHero";
import FareCheck from "./FareCheck";
import Reservations from "../components/Reservations";
import { playAlertSound, showSystemNotification, unlockAlertSound } from "@/lib/alerts";
import { DRIVER_CANCELLED, passengerStep, PAID_IN_CAR, type PassengerStepKey } from "./passenger-step";
import { TAXIYA_LOCALES, type TaxiyaLanguage, pick, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

type Trip = {
  id: string;
  service_type: "taxi" | "vtc";
  pickup_address: string;
  destination_address: string;
  status: string;
  requested_at: string;
  driver_latitude: number | null;
  driver_longitude: number | null;
  driver_location_updated_at: string | null;
  pickup_latitude?: number | null;
  pickup_longitude?: number | null;
  destination_latitude?: number | null;
  destination_longitude?: number | null;
  final_fare_cents: number | null;
  payment_status?: string | null;
  payment_method?: string | null;
};

const words = {
  es: { ratingBanner: "Tienes viajes sin valorar. Valóralos para poder pedir otro viaje:", title: "Mis viajes", subtitle: "Consulta tus solicitudes y su estado.", back: "Volver", refresh: "Actualizar", loading: "Cargando viajes…", empty: "Todavía no tienes viajes solicitados.", login: "Inicia sesión para consultar tus viajes.", error: "No se pudieron cargar los viajes. Comprueba tu conexión e inténtalo de nuevo.", requested: "Buscando conductor", cancel: "Cancelar solicitud", cancelling: "Cancelando…", cancelError: "No se pudo cancelar. El conductor puede haber aceptado ya.", cancelFee: "Si el conductor ya aceptó, se cobrarán 5 € por cancelación.", cancelConfirm: "¿Confirmas que quieres cancelar este viaje? Si el conductor ya lo aceptó y la tarifa está activada, se pueden cobrar 5 €. ", feeCharged: "Viaje cancelado. Se han cobrado 5 € de gastos de cancelación.", accepted: "Viaje aceptado", driver_arriving: "Conductor en camino", in_progress: "En curso", completed: "Completado", cancelled: "Cancelado", taxi: "Taxi", vtc: "VTC", driverLocation: "Ubicación del conductor", openMap: "Ver en el mapa", gpsPending: "Esperando la ubicación GPS del conductor…", fare: "Importe final", pay: "Pagar viaje", paying: "Abriendo pago…", paid: "Pagado", paymentError: "No se pudo iniciar el pago. Inténtalo de nuevo.", rateTitle: "Valora al conductor", rateHint: "Tu opinión ayuda a mejorar el servicio.", stars: "Puntuación", comment: "Comentario (opcional)", submitRating: "Enviar valoración", ratingSaving: "Enviando…", ratingSaved: "Gracias por valorar tu viaje.", alreadyRated: "Ya has valorado este viaje.", ratingError: "No se pudo enviar la valoración. Inténtalo de nuevo." },
  en: { ratingBanner: "You have trips waiting for a rating. Rate them to request another ride:", title: "My rides", subtitle: "View your ride requests and their status.", back: "Back", refresh: "Refresh", loading: "Loading rides…", empty: "You haven't requested any rides yet.", login: "Sign in to view your rides.", error: "Could not load rides. Check your connection and try again.", requested: "Finding a driver", cancel: "Cancel request", cancelling: "Cancelling…", cancelError: "Could not cancel. The driver may have accepted already.", cancelFee: "If the driver has accepted, a €5 cancellation fee will be charged.", cancelConfirm: "Do you want to cancel this ride? If the driver has accepted and the fee is enabled, €5 may be charged.", feeCharged: "Ride cancelled. The €5 cancellation fee has been charged.", accepted: "Ride accepted", driver_arriving: "Driver on the way", in_progress: "In progress", completed: "Completed", cancelled: "Cancelled", taxi: "Taxi", vtc: "VTC", driverLocation: "Driver location", openMap: "View on map", gpsPending: "Waiting for the driver GPS location…", fare: "Final fare", pay: "Pay for ride", paying: "Opening payment…", paid: "Paid", paymentError: "Could not start payment. Please try again.", rateTitle: "Rate your driver", rateHint: "Your feedback helps improve the service.", stars: "Rating", comment: "Comment (optional)", submitRating: "Submit rating", ratingSaving: "Sending…", ratingSaved: "Thank you for rating your ride.", alreadyRated: "You have already rated this ride.", ratingError: "Could not submit your rating. Please try again." },
  ru: { ratingBanner: "У вас есть поездки без оценки. Поставьте оценку, чтобы заказать следующую:", title: "Мои поездки", subtitle: "Здесь отображаются ваши заявки и их статус.", back: "На главную", refresh: "Обновить", loading: "Загружаем поездки…", empty: "У вас пока нет заказанных поездок.", login: "Войдите, чтобы посмотреть свои поездки.", error: "Не удалось загрузить поездки. Проверьте соединение и попробуйте ещё раз.", requested: "Ищем водителя", cancel: "Отменить заказ", cancelling: "Отменяем…", cancelError: "Не удалось отменить. Возможно, водитель уже принял заказ.", cancelFee: "Если водитель уже принял заказ, при отмене спишется 5 €.", cancelConfirm: "Подтверждаете отмену поездки? Если водитель уже принял заказ и сбор включён, могут списать 5 €.", feeCharged: "Заказ отменён. Списано 5 € за отмену.", accepted: "Заказ принят водителем", driver_arriving: "Водитель едет к вам", in_progress: "В пути", completed: "Завершена", cancelled: "Отменена", taxi: "Такси", vtc: "VTC", driverLocation: "Местоположение водителя", openMap: "Открыть карту", gpsPending: "Ожидаем GPS-координаты водителя…", fare: "Итоговая стоимость", pay: "Оплатить поездку", paying: "Открываем оплату…", paid: "Оплачено", paymentError: "Не удалось начать оплату. Попробуйте ещё раз.", rateTitle: "Оценить водителя", rateHint: "Ваша оценка помогает улучшать сервис.", stars: "Оценка", comment: "Комментарий (необязательно)", submitRating: "Отправить оценку", ratingSaving: "Отправляем…", ratingSaved: "Спасибо за оценку поездки.", alreadyRated: "Вы уже оценили эту поездку.", ratingError: "Не удалось отправить оценку. Попробуйте ещё раз." },
  fr: { ratingBanner: "Vous avez des trajets à noter. Notez-les pour pouvoir commander un autre trajet :", title: "Mes trajets", subtitle: "Consultez vos demandes et leur statut.", back: "Retour", refresh: "Actualiser", loading: "Chargement…", empty: "Vous n'avez pas encore demandé de trajet.", login: "Connectez-vous pour consulter vos trajets.", error: "Impossible de charger les trajets. Vérifiez votre connexion et réessayez.", requested: "Recherche d'un chauffeur", cancel: "Annuler la demande", cancelling: "Annulation…", cancelError: "Impossible d’annuler. Le chauffeur a peut-être déjà accepté.", cancelFee: "Si le chauffeur a accepté, des frais d’annulation de 5 € seront facturés.", cancelConfirm: "Confirmez-vous l’annulation ? Si le chauffeur a accepté et que les frais sont activés, 5 € peuvent être facturés.", feeCharged: "Trajet annulé. Les frais d’annulation de 5 € ont été facturés.", accepted: "Trajet accepté", driver_arriving: "Chauffeur en route", in_progress: "En cours", completed: "Terminé", cancelled: "Annulé", taxi: "Taxi", vtc: "VTC", driverLocation: "Position du chauffeur", openMap: "Voir sur la carte", gpsPending: "En attente de la position GPS du chauffeur…", fare: "Montant final", pay: "Payer le trajet", paying: "Ouverture du paiement…", paid: "Payé", paymentError: "Impossible de démarrer le paiement. Réessayez.", rateTitle: "Évaluer le chauffeur", rateHint: "Votre avis nous aide à améliorer le service.", stars: "Note", comment: "Commentaire (facultatif)", submitRating: "Envoyer l’avis", ratingSaving: "Envoi…", ratingSaved: "Merci d’avoir évalué votre trajet.", alreadyRated: "Vous avez déjà évalué ce trajet.", ratingError: "Impossible d’envoyer votre avis. Réessayez." }, de: {"ratingBanner":"Du hast Fahrten, die noch bewertet werden müssen. Bewerte sie, um eine neue Fahrt anzufordern:","title":"Meine Fahrten","subtitle":"Sieh dir deine Fahrtanfragen und ihren Status an.","back":"Zurück","refresh":"Aktualisieren","loading":"Fahrten werden geladen…","empty":"Du hast noch keine Fahrten angefordert.","login":"Melde dich an, um deine Fahrten zu sehen.","error":"Fahrten konnten nicht geladen werden. Prüfe deine Verbindung und versuche es erneut.","requested":"Fahrer wird gesucht","cancel":"Anfrage stornieren","cancelling":"Wird storniert…","cancelError":"Stornierung nicht möglich. Der Fahrer hat eventuell schon angenommen.","cancelFee":"Wenn der Fahrer bereits angenommen hat, wird eine Stornogebühr von 5 € berechnet.","cancelConfirm":"Möchtest du diese Fahrt stornieren? Wenn der Fahrer angenommen hat und die Gebühr aktiv ist, können 5 € berechnet werden.","feeCharged":"Fahrt storniert. Die Stornogebühr von 5 € wurde berechnet.","accepted":"Fahrt angenommen","driver_arriving":"Fahrer ist unterwegs","in_progress":"Unterwegs","completed":"Abgeschlossen","cancelled":"Storniert","taxi":"Taxi","vtc":"VTC","driverLocation":"Standort des Fahrers","openMap":"Auf der Karte ansehen","gpsPending":"Warte auf den GPS-Standort des Fahrers…","fare":"Endpreis","pay":"Fahrt bezahlen","paying":"Zahlung wird geöffnet…","paid":"Bezahlt","paymentError":"Zahlung konnte nicht gestartet werden. Bitte versuche es erneut.","rateTitle":"Bewerte deinen Fahrer","rateHint":"Dein Feedback hilft, den Service zu verbessern.","stars":"Bewertung","comment":"Kommentar (optional)","submitRating":"Bewertung senden","ratingSaving":"Wird gesendet…","ratingSaved":"Danke für deine Bewertung.","alreadyRated":"Du hast diese Fahrt bereits bewertet.","ratingError":"Bewertung konnte nicht gesendet werden. Bitte versuche es erneut."}, it: {"ratingBanner":"Hai corse da valutare. Valutale per richiedere un'altra corsa:","title":"Le mie corse","subtitle":"Visualizza le tue richieste di corsa e il loro stato.","back":"Indietro","refresh":"Aggiorna","loading":"Caricamento corse…","empty":"Non hai ancora richiesto nessuna corsa.","login":"Accedi per vedere le tue corse.","error":"Impossibile caricare le corse. Controlla la connessione e riprova.","requested":"Ricerca autista","cancel":"Annulla richiesta","cancelling":"Annullamento…","cancelError":"Impossibile annullare. L'autista potrebbe aver già accettato.","cancelFee":"Se l'autista ha già accettato, verrà addebitata una penale di annullamento di 5 €.","cancelConfirm":"Vuoi annullare questa corsa? Se l'autista ha accettato e la penale è attiva, possono essere addebitati 5 €.","feeCharged":"Corsa annullata. È stata addebitata la penale di 5 €.","accepted":"Corsa accettata","driver_arriving":"Autista in arrivo","in_progress":"In corso","completed":"Completata","cancelled":"Annullata","taxi":"Taxi","vtc":"VTC","driverLocation":"Posizione dell'autista","openMap":"Vedi sulla mappa","gpsPending":"In attesa della posizione GPS dell'autista…","fare":"Prezzo finale","pay":"Paga la corsa","paying":"Apertura pagamento…","paid":"Pagato","paymentError":"Impossibile avviare il pagamento. Riprova.","rateTitle":"Valuta il tuo autista","rateHint":"Il tuo parere aiuta a migliorare il servizio.","stars":"Valutazione","comment":"Commento (facoltativo)","submitRating":"Invia valutazione","ratingSaving":"Invio…","ratingSaved":"Grazie per aver valutato la corsa.","alreadyRated":"Hai già valutato questa corsa.","ratingError":"Impossibile inviare la valutazione. Riprova."}, zh: {"ratingBanner":"你有待评价的行程。请先评价才能再次叫车：","title":"我的行程","subtitle":"查看你的叫车请求及其状态。","back":"返回","refresh":"刷新","loading":"正在加载行程…","empty":"你还没有叫过车。","login":"请登录查看你的行程。","error":"无法加载行程，请检查网络后重试。","requested":"正在寻找司机","cancel":"取消请求","cancelling":"正在取消…","cancelError":"无法取消，司机可能已接单。","cancelFee":"如果司机已接单，将收取 5 € 取消费。","cancelConfirm":"确定取消此行程吗？如果司机已接单且取消费已启用，可能收取 5 €。","feeCharged":"行程已取消，已收取 5 € 取消费。","accepted":"已接单","driver_arriving":"司机正在赶来","in_progress":"行程中","completed":"已完成","cancelled":"已取消","taxi":"出租车","vtc":"VTC","driverLocation":"司机位置","openMap":"在地图上查看","gpsPending":"正在等待司机的 GPS 位置…","fare":"最终车费","pay":"支付车费","paying":"正在打开支付…","paid":"已支付","paymentError":"无法发起支付，请重试。","rateTitle":"为司机评分","rateHint":"你的反馈有助于改进服务。","stars":"评分","comment":"评论（可选）","submitRating":"提交评分","ratingSaving":"正在发送…","ratingSaved":"感谢你的评价。","alreadyRated":"你已评价过此行程。","ratingError":"评分提交失败，请重试。"}, nl: { ratingBanner: "Je hebt ritten die nog beoordeeld moeten worden. Beoordeel ze om een nieuwe rit te bestellen:", title: "Mijn ritten", subtitle: "Bekijk je aanvragen en hun status.", back: "Terug", refresh: "Vernieuwen", loading: "Ritten laden…", empty: "Je hebt nog geen ritten aangevraagd.", login: "Log in om je ritten te bekijken.", error: "De ritten konden niet worden geladen. Controleer je verbinding en probeer het opnieuw.", requested: "Chauffeur zoeken", cancel: "Aanvraag annuleren", cancelling: "Annuleren…", cancelError: "Annuleren is niet gelukt. Misschien heeft de chauffeur al geaccepteerd.", cancelFee: "Als de chauffeur al heeft geaccepteerd, worden € 5 annuleringskosten in rekening gebracht.", cancelConfirm: "Wil je deze rit annuleren? Als de chauffeur heeft geaccepteerd en de kosten actief zijn, kan € 5 in rekening worden gebracht.", feeCharged: "Rit geannuleerd. De annuleringskosten van € 5 zijn in rekening gebracht.", accepted: "Rit geaccepteerd", driver_arriving: "Chauffeur onderweg", in_progress: "Bezig", completed: "Voltooid", cancelled: "Geannuleerd", taxi: "Taxi", vtc: "VTC", driverLocation: "Locatie van de chauffeur", openMap: "Op de kaart bekijken", gpsPending: "Wachten op de gps-locatie van de chauffeur…", fare: "Eindbedrag", pay: "Rit betalen", paying: "Betaling openen…", paid: "Betaald", paymentError: "De betaling kon niet worden gestart. Probeer het opnieuw.", rateTitle: "Beoordeel je chauffeur", rateHint: "Je mening helpt ons de service te verbeteren.", stars: "Beoordeling", comment: "Opmerking (optioneel)", submitRating: "Beoordeling versturen", ratingSaving: "Versturen…", ratingSaved: "Bedankt voor je beoordeling.", alreadyRated: "Je hebt deze rit al beoordeeld.", ratingError: "De beoordeling is niet verstuurd. Probeer het opnieuw." }, no: { ratingBanner: "Du har turer som ikke er vurdert. Vurder dem for å bestille en ny tur:", title: "Mine turer", subtitle: "Se bestillingene dine og status.", back: "Tilbake", refresh: "Oppdater", loading: "Laster turer…", empty: "Du har ikke bestilt noen turer ennå.", login: "Logg inn for å se turene dine.", error: "Turene kunne ikke lastes. Sjekk nettet og prøv igjen.", requested: "Leter etter sjåfør", cancel: "Avbestill", cancelling: "Avbestiller…", cancelError: "Kunne ikke avbestille. Sjåføren kan allerede ha godtatt.", cancelFee: "Hvis sjåføren har godtatt, påløper et avbestillingsgebyr på 5 €.", cancelConfirm: "Vil du avbestille turen? Hvis sjåføren har godtatt og gebyret er aktivt, kan 5 € belastes.", feeCharged: "Turen er avbestilt. Avbestillingsgebyret på 5 € er belastet.", accepted: "Turen er godtatt", driver_arriving: "Sjåføren er på vei", in_progress: "Underveis", completed: "Fullført", cancelled: "Avbestilt", taxi: "Taxi", vtc: "VTC", driverLocation: "Sjåførens posisjon", openMap: "Se på kartet", gpsPending: "Venter på sjåførens GPS-posisjon…", fare: "Sluttbeløp", pay: "Betal turen", paying: "Åpner betaling…", paid: "Betalt", paymentError: "Betalingen kunne ikke startes. Prøv igjen.", rateTitle: "Vurder sjåføren", rateHint: "Tilbakemeldingen din hjelper oss å bli bedre.", stars: "Vurdering", comment: "Kommentar (valgfritt)", submitRating: "Send vurdering", ratingSaving: "Sender…", ratingSaved: "Takk for vurderingen.", alreadyRated: "Du har allerede vurdert denne turen.", ratingError: "Vurderingen ble ikke sendt. Prøv igjen." },
} as const;

type Language = keyof typeof words;

export default function TripsPage() {
  const [language] = useTaxiyaLanguage();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [paymentBusy, setPaymentBusy] = useState<string | null>(null);
  const [cancelBusy, setCancelBusy] = useState<string | null>(null);
  const [ratedTrips, setRatedTrips] = useState<Set<string>>(() => new Set());
  const [ratingBusy, setRatingBusy] = useState<string | null>(null);
  const [ratingDrafts, setRatingDrafts] = useState<Record<string, number>>({});
  const [ratingNotice, setRatingNotice] = useState<Record<string, string>>({});
  const t = words[language];
  const lastStatus = useRef<{ id: string; status: string } | null>(null);
  const cancelledByMe = useRef<Set<string>>(new Set());
  const [driverCancelled, setDriverCancelled] = useState(false);
  const [fareDone, setFareDone] = useState<Set<string> | null>(null);
  const loadFareChecks = useCallback(async () => {
    const session = await getTaxiyaSession();
    const response = session ? await fetch("/api/trips/fare-check", { headers: { Authorization: "Bearer " + session.access_token }, cache: "no-store" }).catch(() => null) : null;
    const result = response?.ok ? await response.json().catch(() => null) as { done?: string[] } | null : null;
    if (result?.done) setFareDone(new Set(result.done));
  }, []);
  useEffect(() => { void Promise.resolve().then(loadFareChecks); }, [loadFareChecks]);
  // Asked for card and cash alike: otherwise marking "card" would be enough to avoid the check.
  const paidInCar = (trip: Trip) => String(trip.payment_method || "").startsWith("in_car");
  const fareNoted = (id: string) => setFareDone((current) => new Set([...(current || []), id]));
  // The amount comes first, then the stars. Rides from before this rule are not asked again.
  const needsFare = (trip: Trip) => trip.status === "completed" && paidInCar(trip) && !ratedTrips.has(trip.id) && fareDone !== null && !fareDone.has(trip.id);
  useEffect(() => unlockAlertSound(), []);
  // Tell the passenger when something changes, also when the phone lies on the table: assigned, on the way, cancelled by the driver.
  useEffect(() => {
    const before = lastStatus.current;
    const now = before && trips.find((trip) => trip.id === before.id);
    const active = trips.find((trip) => ["requested", "accepted", "driver_arriving", "in_progress"].includes(trip.status));
    lastStatus.current = active ? { id: active.id, status: active.status } : null;
    if (!before || !now || now.status === before.status) return;
    if (now.status === "accepted" || now.status === "driver_arriving") {
      const step = passengerStep(now.status, language);
      playAlertSound();
      void showSystemNotification("TAXIYA · " + step.title, step.text, "taxiya-ride", "/trips");
    } else if (now.status === "cancelled" && !cancelledByMe.current.has(now.id)) {
      const timer = window.setTimeout(() => setDriverCancelled(true), 0);
      playAlertSound();
      void showSystemNotification("TAXIYA", DRIVER_CANCELLED[language].text, "taxiya-ride", "/trips");
      return () => window.clearTimeout(timer);
    }
  }, [trips, language]);
  const cancellationFeeEnabled = process.env.NEXT_PUBLIC_CANCELLATION_FEE_ENABLED === "true";

  const loadTrips = useCallback(async (showLoading = true) => {
    // The quiet refresh must not wipe a message the passenger is reading, nor the ride from the screen.
    if (showLoading) { setLoading(true); setMessage(""); }
    try {
      const session = await getTaxiyaSession();
      if (!session) { setMessage(t.login); setTrips([]); return; }
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !key) throw new Error(t.error);
      const query = new URLSearchParams({
        select: "id,service_type,pickup_address,destination_address,status,requested_at,driver_latitude,driver_longitude,driver_location_updated_at,pickup_latitude,pickup_longitude,destination_latitude,destination_longitude,final_fare_cents,payment_method",
        passenger_id: "eq." + session.user_id,
        order: "requested_at.desc",
        limit: "50",
      });
      const response = await fetch(url + "/rest/v1/trips?" + query.toString(), {
        headers: { apikey: key, Authorization: "Bearer " + session.access_token },
        cache: "no-store",
      });
      if (!response.ok) throw new Error(t.error);
      const loadedTrips = await response.json() as Trip[];
      if (loadedTrips.length > 0) {
        const tripIds = "in.(" + loadedTrips.map((trip) => trip.id).join(",") + ")";
        const [paymentResponse, ratingResponse] = await Promise.all([
          fetch(url + "/rest/v1/trip_payments?" + new URLSearchParams({
            select: "trip_id,payment_status", passenger_id: "eq." + session.user_id, trip_id: tripIds,
          }).toString(), { headers: { apikey: key, Authorization: "Bearer " + session.access_token }, cache: "no-store" }),
          fetch(url + "/rest/v1/trip_ratings?" + new URLSearchParams({
            select: "trip_id,stars", passenger_id: "eq." + session.user_id, trip_id: tripIds,
          }).toString(), { headers: { apikey: key, Authorization: "Bearer " + session.access_token }, cache: "no-store" }),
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
      if (showLoading) setMessage(t.error);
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


  const refreshTrips = useCallback(() => void loadTrips(false), [loadTrips]);

  async function cancelTrip(trip: Trip) {
    const session = await getTaxiyaSession();
    const accessToken = session?.access_token || "";
    if (!accessToken) { setMessage(t.login); return; }
    if (!window.confirm(cancellationFeeEnabled ? t.cancelConfirm : t.cancelConfirm.match(/^[^?？]*[?？]/)?.[0] || t.cancelConfirm)) return;
    setCancelBusy(trip.id);
    cancelledByMe.current.add(trip.id);
    setMessage("");
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !key) throw new Error(t.cancelError);
      const response = await fetch("/api/trips/cancel", {
        method: "POST",
        headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
        body: JSON.stringify({ trip_id: trip.id, confirm_fee: true }),
      });
      const result = await response.json() as { cancelled?: boolean; fee_charged?: boolean; error?: string };
      if (!response.ok || !result.cancelled) { cancelledByMe.current.delete(trip.id); await loadTrips(false); throw new Error(t.cancelError); }
      await loadTrips(false);
      if (result.fee_charged) setMessage(t.feeCharged);
    } catch (error) {
      setMessage(friendlyError(error, t.cancelError));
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
    if (!session?.access_token) { setMessage(t.login); return; }
    const stars = Number(data.get("stars"));
    const comment = String(data.get("comment") || "").trim();
    if (!Number.isInteger(stars) || stars < 1 || stars > 5 || comment.length > 1000) {
      setRatingNotice((current) => ({ ...current, [trip.id]: t.ratingError }));
      return;
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) { setRatingNotice((current) => ({ ...current, [trip.id]: t.ratingError })); return; }
    setRatingBusy(trip.id);
    setRatingNotice((current) => ({ ...current, [trip.id]: "" }));
    try {
      const response = await fetch(url + "/rest/v1/trip_ratings", {
        method: "POST",
        headers: { apikey: key, Authorization: "Bearer " + session.access_token, "Content-Type": "application/json", Prefer: "return=minimal" },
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
    const accessToken = session?.access_token || "";
    if (!accessToken) { setMessage(t.login); return; }
    setPaymentBusy(trip.id);
    setMessage("");
    try {
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken },
        body: JSON.stringify({ trip_id: trip.id }),
      });
      const result = await response.json() as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(t.paymentError);
      window.location.assign(result.url);
    } catch (error) {
      setMessage(friendlyError(error, t.paymentError));
      setPaymentBusy(null);
    }
  }

  useEffect(() => {
    const hasActiveTrip = trips.some((trip) => ["requested", "accepted", "driver_arriving", "in_progress"].includes(trip.status) || (trip.status === "completed" && trip.payment_status !== "paid" && !String(trip.payment_method || "").startsWith("in_car")));
    if (!hasActiveTrip) return;
    const timer = window.setInterval(() => { void loadTrips(false); }, 5000);
    return () => window.clearInterval(timer);
  }, [trips, loadTrips]);

  return (
    <TaxiyaShell wide>
      <div className="mx-auto max-w-3xl">
        <section className="p-2 sm:p-3">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><h1 className="text-[34px] font-black tracking-[-0.03em]">{t.title}</h1><p className="mt-1 text-[16px] text-[#5B5F6B]">{t.subtitle}</p></div>
            <button type="button" onClick={() => void loadTrips()} disabled={loading} className="flex h-12 items-center gap-2 rounded-2xl bg-[#F1F2F5] px-4 text-[15px] font-extrabold text-[#14151A] disabled:opacity-50"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true" className={loading ? "animate-spin" : ""}><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" /></svg>{t.refresh}</button>
          </div>
          {!loading && (!message || trips.length > 0) && (() => {
            const current = trips.find((trip) => ["requested", "accepted", "driver_arriving", "in_progress"].includes(trip.status));
            const unrated = trips.some((trip) => trip.status === "completed" && !ratedTrips.has(trip.id));
            const key: PassengerStepKey = current ? current.status as PassengerStepKey : unrated ? "rate" : trips[0]?.status === "completed" ? "done" : "none";
            return <ActiveTripHero trip={current || null} stepKey={key} language={language}>
              {current?.status === "in_progress" && paidInCar(current) && fareDone && <FareCheck key={current.id} tripId={current.id} riding saved={fareDone.has(current.id)} language={language} onSaved={() => fareNoted(current.id)} />}
            </ActiveTripHero>;
          })()}
          {driverCancelled && !trips.some((trip) => ["requested", "accepted", "driver_arriving", "in_progress"].includes(trip.status)) && <div role="alert" className="ty-pop mt-4 rounded-2xl bg-[#E2001A] p-5 text-white">
            <p className="text-[19px] font-black leading-snug">{DRIVER_CANCELLED[language].text}</p>
            <Link href="/" className="mt-3 inline-flex min-h-[48px] items-center rounded-xl bg-white px-5 text-[16px] font-extrabold text-[#14151A]">{DRIVER_CANCELLED[language].button} →</Link>
          </div>}
          <Reservations viewer="passenger" language={language} onStarted={refreshTrips} />
          {loading && <p className="mt-8 text-sm text-[#625B5B]">{t.loading}</p>}
          {!loading && trips.some((trip) => trip.status === "completed" && !ratedTrips.has(trip.id)) && <p role="alert" className="mt-8 rounded-xl border-2 border-[#E2001A] bg-[#FFF5F5] p-4 text-sm font-bold leading-6 text-[#E2001A]">{t.ratingBanner}</p>}
          {!loading && message && <p role="status" className="mt-8 rounded-xl bg-[#fff4e5] p-4 text-sm leading-6 text-[#80551b]">{message}</p>}
          {!loading && !message && trips.length === 0 && <p className="mt-8 rounded-2xl bg-[#F1F2F5] p-5 text-[16px] font-semibold text-[#5B5F6B]">{t.empty}</p>}
          {!loading && trips.length > 0 && <div className="mt-7 space-y-4">
            {trips.map((trip) => <article key={trip.id} className="ty-rise rounded-3xl border-2 border-[#EEF0F3] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="ty-chip bg-[#E2001A] uppercase text-white">{trip.service_type === "taxi" ? t.taxi : t.vtc}</span>
                <span className="ty-chip bg-[#F1F2F5] text-[#14151A]">{t[trip.status as keyof typeof t] || trip.status}</span>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div><p className="text-xs font-bold uppercase tracking-wide text-[#625B5B]">{pick(language, { es: "Recogida", en: "Pickup", ru: "Откуда", fr: "Départ", de: "Abholung", it: "Partenza", zh: "上车点", nl: "Ophalen", no: "Henting" })}</p><p className="mt-1 text-sm font-semibold">{trip.pickup_address}</p></div>
                <div><p className="text-xs font-bold uppercase tracking-wide text-[#625B5B]">{pick(language, { es: "Destino", en: "Destination", ru: "Куда", fr: "Destination", de: "Ziel", it: "Destinazione", zh: "目的地", nl: "Bestemming", no: "Reisemål" })}</p><p className="mt-1 text-sm font-semibold">{trip.destination_address}</p></div>
              </div>
              <p className="mt-4 text-xs text-[#625B5B]">{new Date(trip.requested_at).toLocaleString(TAXIYA_LOCALES[language])}</p>
              {["requested", "accepted", "driver_arriving"].includes(trip.status) && <div className="mt-4">{cancellationFeeEnabled && <p className="mb-2 text-xs leading-5 text-[#80551b]">{t.cancelFee}</p>}<div className="flex justify-end"><button type="button" disabled={cancelBusy === trip.id} onClick={() => void cancelTrip(trip)} className="rounded-xl border border-[#E5E5E5] px-4 py-2.5 text-sm font-bold text-[#E2001A] disabled:opacity-50">{cancelBusy === trip.id ? t.cancelling : t.cancel}</button></div></div>}
              {needsFare(trip) && <FareCheck tripId={trip.id} riding={false} saved={false} language={language} onSaved={() => fareNoted(trip.id)} />}
              {trip.status === "completed" && !needsFare(trip) && <div className="mt-4 rounded-xl border border-[#E5E5E5] p-4">
                <h3 className="font-extrabold">{t.rateTitle}</h3>
                {ratedTrips.has(trip.id) ? <p className="mt-2 text-sm text-[#26734D]">{t.alreadyRated}</p> : <form className="mt-3 space-y-3" onSubmit={(event) => void submitRating(event, trip)}>
                  <p className="text-xs text-[#625B5B]">{t.rateHint}</p>
                  <fieldset>
                    <legend className="text-sm font-bold">{t.stars}</legend>
                    <input type="hidden" name="stars" value={ratingDrafts[trip.id] ?? 5} />
                    <div className="mt-1 flex items-center gap-1" role="radiogroup" aria-label={t.stars}>
                      {[1,2,3,4,5].map((value) => <button key={value} type="button" role="radio" aria-checked={(ratingDrafts[trip.id] ?? 5) === value} aria-label={value + " / 5"} onClick={() => setRatingDrafts((current) => ({ ...current, [trip.id]: value }))} className="rounded-lg px-1 text-3xl leading-none text-[#E2001A] focus:outline-none focus:ring-2 focus:ring-[#E2001A]">{value <= (ratingDrafts[trip.id] ?? 5) ? "★" : "☆"}</button>)}
                    </div>
                  </fieldset>
                  <label className="block text-sm font-bold">{t.comment}
                    <textarea name="comment" maxLength={1000} rows={2} className="mt-1 w-full rounded-xl border border-[#E5E5E5] bg-white px-3 py-2.5 text-sm font-normal" />
                  </label>
                  {ratingNotice[trip.id] && <p role="status" className="text-sm text-[#625B5B]">{ratingNotice[trip.id]}</p>}
                  <div className="flex justify-end"><button type="submit" disabled={ratingBusy === trip.id} className="rounded-xl bg-[#E2001A] px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-60">{ratingBusy === trip.id ? t.ratingSaving : t.submitRating}</button></div>
                </form>}
                {ratingNotice[trip.id] && ratedTrips.has(trip.id) && <p role="status" className="mt-2 text-sm text-[#26734D]">{ratingNotice[trip.id]}</p>}
              </div>}
              {/* The driver's amount is shown only after the passenger wrote what the taximeter said. */}
              {trip.status === "completed" && trip.final_fare_cents !== null && !needsFare(trip) && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FFCC00] p-4">
                <div><p className="text-xs font-bold uppercase text-[#625B5B]">{t.fare}</p><p className="mt-1 text-lg font-black">{(trip.final_fare_cents / 100).toLocaleString(TAXIYA_LOCALES[language], { style: "currency", currency: "EUR" })}</p></div>
                {String(trip.payment_method || "").startsWith("in_car")
                  ? <span className="text-sm font-extrabold text-[#138A36]">✓ {PAID_IN_CAR[language]}</span>
                  : trip.payment_status === "paid"
                  ? <span className="text-sm font-extrabold text-[#E2001A]">{t.paid}</span>
                  : <button type="button" disabled={paymentBusy === trip.id} onClick={() => void payTrip(trip)} className="ty-btn ty-btn-primary text-[17px]">{paymentBusy === trip.id ? t.paying : t.pay}</button>}
              </div>}
            </article>)}
          </div>}
          <Link href="/" className="mt-8 inline-block text-sm font-bold text-[#E2001A] hover:underline">← {t.back}</Link>
        </section>
      </div>
    </TaxiyaShell>
  );
}

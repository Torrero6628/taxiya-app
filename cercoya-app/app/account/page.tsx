"use client";

import { friendlyError } from "@/lib/friendly-error";
import TaxiyaShell from "../components/TaxiyaShell";
import InstallAppButton from "../components/InstallAppButton";
import DeleteAccountSection from "./DeleteAccountSection";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import { getNativeMessaging, sharedPushState, unregisterPushOnSignOut } from "@/lib/native-push";
import { type TaxiyaLanguage, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

type Profile = {
  id: string;
  role: "passenger" | "driver";
  full_name: string;
  phone: string | null;
  city: string;
  stripe_customer_id?: string | null;
  stripe_default_payment_method_id?: string | null;
  stripe_card_setup_at?: string | null;
};
type SavedPlace = { id: string; label: string; address: string; created_at: string };
type Session = NonNullable<Awaited<ReturnType<typeof getTaxiyaSession>>>;

const copy = {
  es: { title:"Mi cuenta", subtitle:"Tu espacio personal TAXIYA.", profile:"Datos personales", name:"Nombre completo", email:"Correo electrónico", phone:"Teléfono", city:"Ciudad", role:"Tipo de cuenta", passenger:"Pasajero", driver:"Conductor", save:"Guardar cambios", saving:"Guardando…", saved:"Tus datos se han actualizado.", saveError:"No se pudieron guardar los cambios.", places:"Direcciones guardadas", placesHint:"Guarda tu casa, trabajo y otros destinos habituales.", label:"Nombre del lugar", address:"Dirección completa", add:"Añadir dirección", adding:"Añadiendo…", delete:"Eliminar", placeError:"No se pudo guardar la dirección.", noPlaces:"Todavía no has guardado direcciones.", payments:"Método de pago", cardSaved:"Tarjeta configurada", noCard:"No hay ninguna tarjeta configurada.", cardPreview:"La configuración segura de tarjetas se habilitará al activar los pagos de prueba.", addCard:"Añadir tarjeta de forma segura", cardStarting:"Abriendo formulario seguro…", cardError:"No se pudo abrir la configuración de la tarjeta.", cardReady:"Tarjeta verificada y guardada.", cardPending:"El pago seguro se ha completado. Estamos confirmando la tarjeta; actualiza en unos segundos.", cardCancelled:"No se añadió ninguna tarjeta.", placesLoadError:"No se pudieron cargar las direcciones guardadas.", bookRide:"Solicitar un viaje", rides:"Mis viajes", ridesText:"Consulta el historial y el estado de tus solicitudes.", openRides:"Ver mis viajes", logout:"Cerrar sesión", loading:"Cargando tu cuenta…", signIn:"Inicia sesión para ver tu cuenta.", signInLink:"Iniciar sesión", register:"Crear cuenta", error:"No se pudo cargar tu perfil.", connectionError:"No se pudo conectar con TAXIYA. Comprueba tu conexión e inténtalo de nuevo.", home:"Volver al inicio", verified:"Cuenta autenticada", notAvailable:"No disponible", passengerOnly:"Esta sección está preparada para cuentas de pasajero." },
  en: { title:"My account", subtitle:"Your personal TAXIYA space.", profile:"Personal details", name:"Full name", email:"Email address", phone:"Phone", city:"City", role:"Account type", passenger:"Passenger", driver:"Driver", save:"Save changes", saving:"Saving…", saved:"Your details have been updated.", saveError:"Could not save your changes.", places:"Saved addresses", placesHint:"Save your home, work and other frequent destinations.", label:"Place name", address:"Full address", add:"Add address", adding:"Adding…", delete:"Delete", placeError:"Could not save the address.", noPlaces:"You have no saved addresses yet.", payments:"Payment method", cardSaved:"Card configured", noCard:"No card is configured.", cardPreview:"Secure card setup will be enabled when test payments are activated.", addCard:"Add card securely", cardStarting:"Opening secure form…", cardError:"Could not open card setup.", cardReady:"Your card has been verified and saved.", cardPending:"Secure setup completed. We are confirming your card; refresh in a few seconds.", cardCancelled:"No card was added.", placesLoadError:"Saved addresses could not be loaded.", bookRide:"Book a ride", rides:"My rides", ridesText:"View your ride history and request status.", openRides:"View my rides", logout:"Sign out", loading:"Loading your account…", signIn:"Sign in to view your account.", signInLink:"Sign in", register:"Create account", error:"Could not load your profile.", connectionError:"Could not connect to TAXIYA. Check your connection and try again.", home:"Back to home", verified:"Authenticated account", notAvailable:"Unavailable", passengerOnly:"This area is designed for passenger accounts." },
  ru: { title:"Личный кабинет пассажира", subtitle:"Твоё личное пространство TAXIYA.", profile:"Личные данные", name:"Имя и фамилия", email:"Электронная почта", phone:"Телефон", city:"Город", role:"Тип аккаунта", passenger:"Пассажир", driver:"Водитель", save:"Сохранить изменения", saving:"Сохраняю…", saved:"Личные данные обновлены.", saveError:"Не удалось сохранить изменения.", places:"Сохранённые адреса", placesHint:"Добавь дом, работу и другие часто используемые адреса.", label:"Название места", address:"Полный адрес", add:"Добавить адрес", adding:"Добавляю…", delete:"Удалить", placeError:"Не удалось сохранить адрес.", noPlaces:"Сохранённых адресов пока нет.", payments:"Банковская карта", cardSaved:"Карта настроена", noCard:"Банковская карта ещё не добавлена.", cardPreview:"Безопасное добавление карты включим после активации тестовых платежей.", addCard:"Безопасно добавить карту", cardStarting:"Открываю защищённую форму…", cardError:"Не удалось открыть форму добавления карты.", cardReady:"Карта проверена и сохранена.", cardPending:"Защищённая настройка завершена. Подтверждаем карту; обнови страницу через несколько секунд.", cardCancelled:"Карта не добавлена.", placesLoadError:"Не удалось загрузить сохранённые адреса.", bookRide:"Заказать поездку", rides:"Мои поездки", ridesText:"История поездок и статусы заказов.", openRides:"Открыть поездки", logout:"Выйти из аккаунта", loading:"Загружаю личный кабинет…", signIn:"Войди, чтобы открыть личный кабинет.", signInLink:"Войти", register:"Регистрация", error:"Не удалось загрузить профиль.", connectionError:"Не удалось подключиться к TAXIYA. Проверь интернет и попробуй ещё раз.", home:"На главную", verified:"Аккаунт авторизован", notAvailable:"Недоступно", passengerOnly:"Этот раздел предназначен для пассажиров." },
  fr: { title:"Mon compte", subtitle:"Votre espace personnel TAXIYA.", profile:"Informations personnelles", name:"Nom complet", email:"Adresse e-mail", phone:"Téléphone", city:"Ville", role:"Type de compte", passenger:"Passager", driver:"Chauffeur", save:"Enregistrer", saving:"Enregistrement…", saved:"Vos informations ont été mises à jour.", saveError:"Impossible d’enregistrer les modifications.", places:"Adresses enregistrées", placesHint:"Enregistrez votre domicile, votre travail et vos destinations fréquentes.", label:"Nom du lieu", address:"Adresse complète", add:"Ajouter une adresse", adding:"Ajout…", delete:"Supprimer", placeError:"Impossible d’enregistrer l’adresse.", noPlaces:"Aucune adresse enregistrée pour le moment.", payments:"Moyen de paiement", cardSaved:"Carte configurée", noCard:"Aucune carte configurée.", cardPreview:"La configuration sécurisée sera activée avec les paiements de test.", addCard:"Ajouter une carte en toute sécurité", cardStarting:"Ouverture du formulaire sécurisé…", cardError:"Impossible d’ouvrir la configuration de la carte.", cardReady:"Votre carte a été vérifiée et enregistrée.", cardPending:"La configuration sécurisée est terminée. Nous confirmons votre carte ; actualisez dans quelques secondes.", cardCancelled:"Aucune carte n’a été ajoutée.", placesLoadError:"Impossible de charger les adresses enregistrées.", bookRide:"Commander un trajet", rides:"Mes trajets", ridesText:"Consultez l’historique et le statut de vos demandes.", openRides:"Voir mes trajets", logout:"Se déconnecter", loading:"Chargement de votre compte…", signIn:"Connectez-vous pour consulter votre compte.", signInLink:"Se connecter", register:"Créer un compte", error:"Impossible de charger votre profil.", connectionError:"Impossible de se connecter à TAXIYA. Vérifiez votre connexion et réessayez.", home:"Retour à l’accueil", verified:"Compte authentifié", notAvailable:"Indisponible", passengerOnly:"Cette section est réservée aux comptes passagers." }, de: {"title":"Mein Konto","subtitle":"Dein persönlicher TAXIYA-Bereich.","profile":"Persönliche Daten","name":"Vollständiger Name","email":"E-Mail-Adresse","phone":"Telefon","city":"Stadt","role":"Kontotyp","passenger":"Fahrgast","driver":"Fahrer","save":"Änderungen speichern","saving":"Wird gespeichert…","saved":"Deine Daten wurden aktualisiert.","saveError":"Deine Änderungen konnten nicht gespeichert werden.","places":"Gespeicherte Adressen","placesHint":"Speichere Zuhause, Arbeit und andere häufige Ziele.","label":"Name des Ortes","address":"Vollständige Adresse","add":"Adresse hinzufügen","adding":"Wird hinzugefügt…","delete":"Löschen","placeError":"Die Adresse konnte nicht gespeichert werden.","noPlaces":"Du hast noch keine gespeicherten Adressen.","payments":"Zahlungsmethode","cardSaved":"Karte eingerichtet","noCard":"Keine Karte eingerichtet.","cardPreview":"Die sichere Karteneinrichtung wird aktiviert, sobald Testzahlungen freigeschaltet sind.","addCard":"Karte sicher hinzufügen","cardStarting":"Sicheres Formular wird geöffnet…","cardError":"Karteneinrichtung konnte nicht geöffnet werden.","cardReady":"Deine Karte wurde geprüft und gespeichert.","cardPending":"Sichere Einrichtung abgeschlossen. Wir bestätigen deine Karte; aktualisiere in ein paar Sekunden.","cardCancelled":"Es wurde keine Karte hinzugefügt.","placesLoadError":"Gespeicherte Adressen konnten nicht geladen werden.","bookRide":"Fahrt buchen","rides":"Meine Fahrten","ridesText":"Sieh dir deinen Fahrtverlauf und den Status deiner Anfragen an.","openRides":"Meine Fahrten ansehen","logout":"Abmelden","loading":"Dein Konto wird geladen…","signIn":"Melde dich an, um dein Konto zu sehen.","signInLink":"Anmelden","register":"Konto erstellen","error":"Dein Profil konnte nicht geladen werden.","connectionError":"Keine Verbindung zu TAXIYA. Prüfe deine Verbindung und versuche es erneut.","home":"Zur Startseite","verified":"Authentifiziertes Konto","notAvailable":"Nicht verfügbar","passengerOnly":"Dieser Bereich ist für Fahrgastkonten gedacht."}, it: {"title":"Il mio account","subtitle":"Il tuo spazio personale TAXIYA.","profile":"Dati personali","name":"Nome completo","email":"Indirizzo e-mail","phone":"Telefono","city":"Città","role":"Tipo di account","passenger":"Passeggero","driver":"Autista","save":"Salva modifiche","saving":"Salvataggio…","saved":"I tuoi dati sono stati aggiornati.","saveError":"Impossibile salvare le modifiche.","places":"Indirizzi salvati","placesHint":"Salva casa, lavoro e altre destinazioni frequenti.","label":"Nome del luogo","address":"Indirizzo completo","add":"Aggiungi indirizzo","adding":"Aggiunta…","delete":"Elimina","placeError":"Impossibile salvare l'indirizzo.","noPlaces":"Non hai ancora indirizzi salvati.","payments":"Metodo di pagamento","cardSaved":"Carta configurata","noCard":"Nessuna carta configurata.","cardPreview":"La configurazione sicura della carta sarà attivata quando verranno abilitati i pagamenti di prova.","addCard":"Aggiungi carta in sicurezza","cardStarting":"Apertura del modulo sicuro…","cardError":"Impossibile aprire la configurazione della carta.","cardReady":"La tua carta è stata verificata e salvata.","cardPending":"Configurazione completata. Stiamo confermando la carta; aggiorna tra qualche secondo.","cardCancelled":"Nessuna carta aggiunta.","placesLoadError":"Impossibile caricare gli indirizzi salvati.","bookRide":"Prenota una corsa","rides":"Le mie corse","ridesText":"Visualizza lo storico delle corse e lo stato delle richieste.","openRides":"Vedi le mie corse","logout":"Esci","loading":"Caricamento del tuo account…","signIn":"Accedi per vedere il tuo account.","signInLink":"Accedi","register":"Crea account","error":"Impossibile caricare il profilo.","connectionError":"Impossibile connettersi a TAXIYA. Controlla la connessione e riprova.","home":"Torna alla home","verified":"Account autenticato","notAvailable":"Non disponibile","passengerOnly":"Questa sezione è pensata per gli account passeggero."}, zh: {"title":"我的账户","subtitle":"你的 TAXIYA 个人空间。","profile":"个人信息","name":"姓名","email":"电子邮箱","phone":"电话","city":"城市","role":"账户类型","passenger":"乘客","driver":"司机","save":"保存更改","saving":"正在保存…","saved":"你的信息已更新。","saveError":"无法保存更改。","places":"常用地址","placesHint":"保存家、公司和其他常去的地点。","label":"地点名称","address":"完整地址","add":"添加地址","adding":"正在添加…","delete":"删除","placeError":"无法保存地址。","noPlaces":"你还没有保存的地址。","payments":"付款方式","cardSaved":"银行卡已设置","noCard":"未设置银行卡。","cardPreview":"测试支付启用后将开放安全的银行卡设置。","addCard":"安全添加银行卡","cardStarting":"正在打开安全表单…","cardError":"无法打开银行卡设置。","cardReady":"你的银行卡已验证并保存。","cardPending":"安全设置已完成，正在确认银行卡，请几秒后刷新。","cardCancelled":"未添加银行卡。","placesLoadError":"无法加载常用地址。","bookRide":"叫车","rides":"我的行程","ridesText":"查看行程记录和请求状态。","openRides":"查看我的行程","logout":"退出登录","loading":"正在加载你的账户…","signIn":"请登录查看你的账户。","signInLink":"登录","register":"创建账户","error":"无法加载你的资料。","connectionError":"无法连接 TAXIYA，请检查网络后重试。","home":"返回首页","verified":"已认证账户","notAvailable":"不可用","passengerOnly":"此区域为乘客账户设计。"}, nl: { title:"Mijn account", subtitle:"Jouw persoonlijke TAXIYA-ruimte.", profile:"Persoonsgegevens", name:"Volledige naam", email:"E-mailadres", phone:"Telefoon", city:"Plaats", role:"Soort account", passenger:"Passagier", driver:"Chauffeur", save:"Wijzigingen opslaan", saving:"Opslaan…", saved:"Je gegevens zijn bijgewerkt.", saveError:"De wijzigingen konden niet worden opgeslagen.", places:"Opgeslagen adressen", placesHint:"Bewaar je huis, werk en andere vaste bestemmingen.", label:"Naam van de plek", address:"Volledig adres", add:"Adres toevoegen", adding:"Toevoegen…", delete:"Verwijderen", placeError:"Het adres kon niet worden opgeslagen.", noPlaces:"Je hebt nog geen opgeslagen adressen.", payments:"Betaalwijze", cardSaved:"Kaart ingesteld", noCard:"Er is geen kaart ingesteld.", cardPreview:"Veilig een kaart instellen kan zodra testbetalingen zijn geactiveerd.", addCard:"Kaart veilig toevoegen", cardStarting:"Beveiligd formulier openen…", cardError:"Het instellen van de kaart kon niet worden geopend.", cardReady:"Je kaart is gecontroleerd en opgeslagen.", cardPending:"Klaar. We bevestigen je kaart; vernieuw over een paar seconden.", cardCancelled:"Er is geen kaart toegevoegd.", placesLoadError:"De opgeslagen adressen konden niet worden geladen.", bookRide:"Rit bestellen", rides:"Mijn ritten", ridesText:"Bekijk je eerdere ritten en de status van aanvragen.", openRides:"Mijn ritten bekijken", logout:"Uitloggen", loading:"Je account laden…", signIn:"Log in om je account te bekijken.", signInLink:"Inloggen", register:"Account aanmaken", error:"Je profiel kon niet worden geladen.", connectionError:"Geen verbinding met TAXIYA. Controleer je verbinding en probeer het opnieuw.", home:"Terug naar start", verified:"Ingelogd account", notAvailable:"Niet beschikbaar", passengerOnly:"Dit gedeelte is bedoeld voor passagiersaccounts." }, no: { title:"Min konto", subtitle:"Ditt personlige TAXIYA-område.", profile:"Personopplysninger", name:"Fullt navn", email:"E-postadresse", phone:"Telefon", city:"By", role:"Kontotype", passenger:"Passasjer", driver:"Sjåfør", save:"Lagre endringer", saving:"Lagrer…", saved:"Opplysningene dine er oppdatert.", saveError:"Endringene kunne ikke lagres.", places:"Lagrede adresser", placesHint:"Lagre hjem, jobb og andre faste reisemål.", label:"Navn på stedet", address:"Full adresse", add:"Legg til adresse", adding:"Legger til…", delete:"Slett", placeError:"Adressen kunne ikke lagres.", noPlaces:"Du har ingen lagrede adresser ennå.", payments:"Betalingsmåte", cardSaved:"Kort er lagt inn", noCard:"Ingen kort er lagt inn.", cardPreview:"Trygg kortregistrering aktiveres når testbetalinger er slått på.", addCard:"Legg til kort trygt", cardStarting:"Åpner sikkert skjema…", cardError:"Kortregistreringen kunne ikke åpnes.", cardReady:"Kortet er bekreftet og lagret.", cardPending:"Ferdig. Vi bekrefter kortet; oppdater om noen sekunder.", cardCancelled:"Ingen kort ble lagt til.", placesLoadError:"Lagrede adresser kunne ikke lastes.", bookRide:"Bestill en tur", rides:"Mine turer", ridesText:"Se tidligere turer og status på bestillinger.", openRides:"Se turene mine", logout:"Logg ut", loading:"Laster kontoen din…", signIn:"Logg inn for å se kontoen din.", signInLink:"Logg inn", register:"Opprett konto", error:"Profilen din kunne ikke lastes.", connectionError:"Fikk ikke kontakt med TAXIYA. Sjekk nettet og prøv igjen.", home:"Tilbake til forsiden", verified:"Innlogget konto", notAvailable:"Ikke ledig", passengerOnly:"Dette området er for passasjerkontoer." },
} as const;

const field = "w-full rounded-xl border border-[#E5E5E5] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#E2001A] focus:ring-4 focus:ring-[#E2001A]/10";

// Passengers pay the driver in the car; saved cards exist only in the Stripe mode.
const STRIPE_CARDS = process.env.NEXT_PUBLIC_TAXIYA_PAYMENT_MODE === "stripe";

export default function AccountPage() {
  const [language] = useTaxiyaLanguage();
  const t = copy[language];
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState("");
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [cardBusy, setCardBusy] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [message, setMessage] = useState("");
  const [session, setSession] = useState<Session | null>(null);

  const request = useCallback(async (path: string, init: RequestInit = {}, failureMessage: string = t.error) => {
    if (!session) throw new Error(t.error);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) throw new Error(t.error);
    const response = await fetch(url + path, {
      ...init,
      headers: { apikey: key, Authorization: "Bearer " + session.access_token, ...(init.body ? { "Content-Type":"application/json" } : {}), ...init.headers },
      cache: "no-store",
    });
    if (!response.ok) throw new Error(failureMessage);
    return response;
  }, [session, t.error]);

  const loadProfile = useCallback(async () => {
    try {
      const current = await getTaxiyaSession();
      if (!current) { setProfile(null); setLoading(false); return null; }
      setSession(current);
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !key) throw new Error(t.error);
      const headers = { apikey:key, Authorization:"Bearer " + current.access_token };
      const [profileResponse, authResponse] = await Promise.all([
        fetch(url + "/rest/v1/profiles?select=id,role,full_name,phone,city,stripe_customer_id,stripe_default_payment_method_id,stripe_card_setup_at&id=eq." + encodeURIComponent(current.user_id) + "&limit=1", { headers, cache:"no-store" }),
        fetch(url + "/auth/v1/user", { headers, cache:"no-store" }),
      ]);
      if (!profileResponse.ok || !authResponse.ok) throw new Error(t.error);
      const rows = await profileResponse.json() as Profile[];
      if (!rows[0]) throw new Error(t.error);
      setProfile(rows[0]);
      const authUser = await authResponse.json() as {email?:string};
      setEmail(authUser.email || "");
      if (rows[0].role === "passenger") {
        setPlacesLoading(true);
        setPlacesError("");
        try {
          const placesResponse = await fetch(url + "/rest/v1/passenger_saved_places?select=id,label,address,created_at&order=created_at.desc", { headers, cache:"no-store" });
          if (!placesResponse.ok) throw new Error(t.placesLoadError);
          setPlaces(await placesResponse.json() as SavedPlace[]);
        } catch {
          setPlaces([]);
          setPlacesError(t.placesLoadError);
        } finally { setPlacesLoading(false); }
      } else { setPlaces([]); }
      return rows[0];
    } catch (error) {
      setMessage(error instanceof TypeError ? t.connectionError : error instanceof Error ? error.message : t.error);
      return null;
    } finally { setLoading(false); }
  }, [t.error, t.placesLoadError]);

  useEffect(() => { void Promise.resolve().then(loadProfile); }, [loadProfile]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cardState = params.get("card");
    if (!cardState) return;
    window.history.replaceState(null, "", window.location.pathname);
    if (cardState === "cancelled") { window.setTimeout(() => setMessage(t.cardCancelled), 0); return; }
    if (cardState !== "ready") return;
    let cancelled = false;
    let timer: number | undefined;
    let attempts = 0;
    timer = window.setTimeout(() => setMessage(t.cardPending), 0);
    const confirmCard = async () => {
      const loaded = await loadProfile();
      if (cancelled) return;
      if (loaded?.stripe_default_payment_method_id) { setMessage(t.cardReady); return; }
      attempts += 1;
      if (attempts < 8) timer = window.setTimeout(() => { void confirmCard(); }, 1500);
      else setMessage(t.cardPending);
    };
    void confirmCard();
    return () => { cancelled = true; if (timer) window.clearTimeout(timer); };
  }, [loadProfile, t.cardCancelled, t.cardPending, t.cardReady]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || saving) return;
    const data = new FormData(event.currentTarget);
    const full_name = String(data.get("full_name") || "").trim();
    const phone = String(data.get("phone") || "").trim();
    const city = String(data.get("city") || "").trim();
    if (full_name.length < 2 || full_name.length > 100 || phone.length > 30 || !city || city.length > 100) { setMessage(t.saveError); return; }
    setSaving(true); setMessage("");
    try {
      await request("/rest/v1/profiles?id=eq." + encodeURIComponent(profile.id), { method:"PATCH", headers:{Prefer:"return=representation"}, body:JSON.stringify({full_name,phone:phone || null,city}) }, t.saveError);
      setProfile({...profile,full_name,phone:phone || null,city});
      setMessage(t.saved);
    } catch (error) { setMessage(friendlyError(error, t.saveError)); }
    finally { setSaving(false); }
  }

  async function addPlace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (adding) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const label = String(data.get("label") || "").trim();
    const address = String(data.get("address") || "").trim();
    if (!label || label.length > 40 || !address || address.length > 250) { setMessage(t.placeError); return; }
    setAdding(true); setMessage("");
    try {
      const response = await request("/rest/v1/passenger_saved_places", { method:"POST", headers:{Prefer:"return=representation"}, body:JSON.stringify({label,address}) }, t.placeError);
      const created = await response.json() as SavedPlace[];
      if (created[0]) setPlaces((current) => [created[0],...current]);
      form.reset();
    } catch (error) { setMessage(friendlyError(error, t.placeError)); }
    finally { setAdding(false); }
  }

  async function startCardSetup() {
    if (!session || cardBusy) return;
    setCardBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/stripe/setup-card", {
        method: "POST",
        headers: { Authorization: "Bearer " + session.access_token },
        cache: "no-store",
      });
      const result = await response.json() as { url?: string; card_ready?: boolean; error?: string };
      if (!response.ok) throw new Error(result.error || t.cardError);
      if (result.url) { window.location.assign(result.url); return; }
      if (result.card_ready) { await loadProfile(); return; }
      throw new Error(t.cardError);
    } catch (error) {
      setMessage(friendlyError(error, t.cardError));
    } finally { setCardBusy(false); }
  }

  async function deletePlace(id: string) {
    try {
      await request("/rest/v1/passenger_saved_places?id=eq." + encodeURIComponent(id), { method:"DELETE" }, t.placeError);
      setPlaces((current) => current.filter((place) => place.id !== id));
    } catch (error) { setMessage(friendlyError(error, t.placeError)); }
  }

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    // In the native app, first stop this phone from receiving this account's notifications (needs the live session).
    const native = getNativeMessaging();
    if (native && session) await unregisterPushOnSignOut(native.plugin, session.access_token, sharedPushState).catch(() => undefined);
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (url && key && session?.access_token) {
        await fetch(url + "/auth/v1/logout", {
          method: "POST",
          headers: { apikey: key, Authorization: "Bearer " + session.access_token },
          cache: "no-store",
        });
      }
    } catch {
      // Always clear the local session even if the network is unavailable.
    } finally {
      localStorage.removeItem("taxiya_session");
      setSession(null);
      router.replace("/");
    }
  }

  return (
    <TaxiyaShell wide>
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="text-sm font-bold text-[#E2001A] hover:underline">← {t.home}</Link>
        </header>
        <div className="mt-9">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#E2001A]">TAXIYA · España</p>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl">{t.title}</h1>
          <p className="mt-2 text-sm text-[#625B5B]">{t.subtitle}</p>
        </div>
        {loading ? <p className="mt-8 rounded-2xl border border-[#F2E7E3] bg-white p-6 text-sm">{t.loading}</p> : !profile ? (
          <section className="mt-8 rounded-3xl border border-[#F2E7E3] bg-white p-7">
            <p className="text-base font-bold">{message || t.signIn}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/login" className="ty-btn ty-btn-primary text-[17px]">{t.signInLink}</Link>
              <Link href="/register" className="rounded-xl border border-[#FFCC00] px-5 py-3 text-sm font-extrabold text-[#E2001A]">{t.register}</Link>
            </div>
          </section>
        ) : (
          <>
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FFCC00] p-5">
              <div><p className="text-lg font-black">{profile.full_name}</p><p className="mt-1 text-xs font-semibold text-[#625B5B]">{email}</p></div>
              <span className="rounded-full bg-white px-3 py-2 text-xs font-extrabold text-[#E2001A]">{profile.role === "driver" ? t.driver : t.passenger}</span>
            </div>
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <section className="rounded-3xl border border-[#F2E7E3] bg-white p-6">
                <h2 className="text-lg font-black">{t.profile}</h2>
                <form onSubmit={saveProfile} className="mt-5 space-y-4">
                  <label className="block text-sm font-bold">{t.name}<input className={field + " mt-2"} name="full_name" defaultValue={profile.full_name} maxLength={100} required /></label>
                  <label className="block text-sm font-bold">{t.email}<input className={field + " mt-2 bg-[#F7F5F3]"} value={email} readOnly /></label>
                  <label className="block text-sm font-bold">{t.phone}<input className={field + " mt-2"} name="phone" type="tel" defaultValue={profile.phone || ""} maxLength={30} /></label>
                  <label className="block text-sm font-bold">{t.city}<input className={field + " mt-2"} name="city" defaultValue={profile.city} maxLength={100} required /></label>
                  <p className="text-xs text-[#756B6B]">{t.role}: {profile.role === "driver" ? t.driver : t.passenger}</p>
                  <button disabled={saving} className="w-full rounded-xl bg-[#E2001A] px-5 py-3.5 text-sm font-extrabold text-white disabled:opacity-60">{saving ? t.saving : t.save}</button>
                </form>
              </section>
              <div className="space-y-5">
                {profile.role === "passenger" && <section className="rounded-3xl border border-[#F2E7E3] bg-white p-6">
                  <h2 className="text-lg font-black">{t.places}</h2>
                  <p className="mt-2 text-sm leading-6 text-[#756B6B]">{t.placesHint}</p>
                  <div className="mt-4 space-y-3">
                    {placesLoading ? <p className="rounded-xl bg-[#FFF8DC] p-3 text-sm text-[#756B6B]">{t.loading}</p> : placesError ? <p role="alert" className="rounded-xl bg-[#FFF1D6] p-3 text-sm text-[#80551b]">{placesError}</p> : places.length === 0 ? <p className="rounded-xl bg-[#FFF8DC] p-3 text-sm text-[#756B6B]">{t.noPlaces}</p> : places.map((place) => <div key={place.id} className="flex items-start justify-between gap-3 rounded-xl border border-[#F2E7E3] p-3"><div className="min-w-0"><p className="text-sm font-extrabold">{place.label}</p><p className="mt-1 break-words text-xs text-[#756B6B]">{place.address}</p></div><button type="button" onClick={() => void deletePlace(place.id)} className="shrink-0 text-xs font-bold text-[#E2001A] hover:underline">{t.delete}</button></div>)}
                  </div>
                  <form onSubmit={addPlace} className="mt-4 space-y-3 border-t border-[#F2E7E3] pt-4">
                    <input className={field} name="label" placeholder={t.label} maxLength={40} required />
                    <input className={field} name="address" placeholder={t.address} maxLength={250} required />
                    <button disabled={adding} className="w-full rounded-xl border border-[#FFCC00] px-4 py-3 text-sm font-extrabold text-[#E2001A] disabled:opacity-60">{adding ? t.adding : t.add}</button>
                  </form>
                </section>}
                {STRIPE_CARDS && profile.role === "passenger" && <section className="rounded-3xl border border-[#F2E7E3] bg-white p-6">
                  <h2 className="text-lg font-black">{t.payments}</h2>
                  <p className="mt-3 text-sm font-bold">{profile.stripe_default_payment_method_id ? t.cardSaved : t.noCard}</p>
                  <p className="mt-2 text-xs leading-5 text-[#756B6B]">{t.cardPreview}</p>
                  {!profile.stripe_default_payment_method_id && <button type="button" onClick={() => void startCardSetup()} disabled={cardBusy || !session} className="mt-4 w-full rounded-xl border border-[#FFCC00] px-4 py-3 text-sm font-extrabold text-[#E2001A] disabled:opacity-60">{cardBusy ? t.cardStarting : t.addCard}</button>}
                </section>}
                {profile.role === "passenger" && <section className="rounded-3xl border border-[#F2E7E3] bg-white p-6">
                  <h2 className="text-lg font-black">{t.rides}</h2>
                  <p className="mt-2 text-sm leading-6 text-[#756B6B]">{t.ridesText}</p>
                  <div className="mt-4 flex flex-wrap gap-2"><Link href="/trips" className="inline-flex ty-btn ty-btn-primary text-[17px]">{t.openRides} →</Link><Link href="/" className="inline-flex rounded-xl border border-[#FFCC00] px-5 py-3 text-sm font-extrabold text-[#E2001A]">{t.bookRide}</Link></div>
                </section>}
              </div>
            </div>
            <div className="mt-6 max-w-xl"><InstallAppButton language={language} /></div>
            <DeleteAccountSection language={language} />
            <div className="mt-6 flex justify-end"><button type="button" onClick={() => void signOut()} disabled={signingOut} className="rounded-xl border border-[#E5E5E5] bg-white px-5 py-3 text-sm font-bold text-[#E2001A] disabled:opacity-60">{signingOut ? "…" : t.logout}</button></div>
          </>
        )}
        {message && profile && <p role="status" className="mt-4 rounded-xl bg-[#FFF1D6] p-4 text-sm">{message}</p>}
      </div>
    </TaxiyaShell>
  );
}

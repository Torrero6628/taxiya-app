"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import { useTaxiyaLanguage } from "@/lib/use-taxiya-language";

type Profile = {
  id: string;
  role: "passenger" | "driver";
  full_name: string;
  phone: string | null;
  city: string;
  stripe_customer_id?: string | null;
  stripe_default_payment_method_id?: string | null;
};

const copy = {
  es: { title: "Mi cuenta", subtitle: "Tu perfil y tus servicios TAXIYA.", profile: "Datos personales", name: "Nombre", email: "Correo", phone: "Teléfono", city: "Ciudad", role: "Tipo de cuenta", passenger: "Pasajero", driver: "Conductor", payments: "Método de pago", cardSaved: "Tarjeta registrada", noCard: "Todavía no hay una tarjeta registrada.", cardPreview: "La gestión segura de tarjetas estará disponible al abrir el servicio.", rides: "Mis viajes", ridesText: "Consulta tus solicitudes y el estado de cada viaje.", openRides: "Ver mis viajes", edit: "Editar datos", logout: "Cerrar sesión", loading: "Cargando tu cuenta…", signIn: "Inicia sesión para ver tu cuenta.", signInLink: "Iniciar sesión", register: "Crear cuenta", error: "No se pudo cargar tu perfil. Inténtalo de nuevo.", home: "Volver al inicio", verified: "Cuenta autenticada", notAvailable: "No disponible en la vista previa" },
  en: { title: "My account", subtitle: "Your TAXIYA profile and services.", profile: "Personal details", name: "Name", email: "Email", phone: "Phone", city: "City", role: "Account type", passenger: "Passenger", driver: "Driver", payments: "Payment method", cardSaved: "Card registered", noCard: "No card has been registered yet.", cardPreview: "Secure card management will be available when the service opens.", rides: "My rides", ridesText: "View your requests and each ride's status.", openRides: "View my rides", edit: "Edit details", logout: "Sign out", loading: "Loading your account…", signIn: "Sign in to view your account.", signInLink: "Sign in", register: "Create account", error: "Could not load your profile. Please try again.", home: "Back to home", verified: "Authenticated account", notAvailable: "Unavailable in preview" },
  ru: { title: "Мой кабинет", subtitle: "Твой профиль и сервисы TAXIYA.", profile: "Личные данные", name: "Имя", email: "Электронная почта", phone: "Телефон", city: "Город", role: "Тип аккаунта", passenger: "Пассажир", driver: "Водитель", payments: "Способ оплаты", cardSaved: "Карта зарегистрирована", noCard: "Банковская карта пока не добавлена.", cardPreview: "Безопасное управление картой откроется после запуска сервиса.", rides: "Мои поездки", ridesText: "Смотри свои заявки и статус каждой поездки.", openRides: "Посмотреть поездки", edit: "Изменить данные", logout: "Выйти из аккаунта", loading: "Загружаем твой кабинет…", signIn: "Войди, чтобы открыть личный кабинет.", signInLink: "Войти", register: "Создать аккаунт", error: "Не удалось загрузить профиль. Попробуй ещё раз.", home: "На главную", verified: "Аккаунт авторизован", notAvailable: "Недоступно в тестовом режиме" },
  fr: { title: "Mon compte", subtitle: "Votre profil et vos services TAXIYA.", profile: "Informations personnelles", name: "Nom", email: "E-mail", phone: "Téléphone", city: "Ville", role: "Type de compte", passenger: "Passager", driver: "Chauffeur", payments: "Moyen de paiement", cardSaved: "Carte enregistrée", noCard: "Aucune carte n'est encore enregistrée.", cardPreview: "La gestion sécurisée des cartes sera disponible à l'ouverture du service.", rides: "Mes trajets", ridesText: "Consultez vos demandes et le statut de chaque trajet.", openRides: "Voir mes trajets", edit: "Modifier les informations", logout: "Se déconnecter", loading: "Chargement de votre compte…", signIn: "Connectez-vous pour consulter votre compte.", signInLink: "Se connecter", register: "Créer un compte", error: "Impossible de charger votre profil. Réessayez.", home: "Retour à l'accueil", verified: "Compte authentifié", notAvailable: "Indisponible en aperçu" },
} as const;

export default function AccountPage() {
  const [language] = useTaxiyaLanguage();
  const t = copy[language];
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setMessage("");
    try {
      const session = await getTaxiyaSession();
      if (!session) { setProfile(null); return; }
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !key) throw new Error(t.error);
      const response = await fetch(url + "/rest/v1/profiles?select=id,role,full_name,phone,city,stripe_customer_id,stripe_default_payment_method_id&id=eq." + encodeURIComponent(session.user_id) + "&limit=1", {
        headers: { apikey: key, Authorization: "Bearer " + session.access_token },
        cache: "no-store",
      });
      if (!response.ok) throw new Error(t.error);
      const rows = await response.json() as Profile[];
      if (!rows[0]) throw new Error(t.error);
      setProfile(rows[0]);
      const authResponse = await fetch(url + "/auth/v1/user", { headers: { apikey: key, Authorization: "Bearer " + session.access_token }, cache: "no-store" });
      if (authResponse.ok) {
        const user = await authResponse.json() as { email?: string };
        setEmail(user.email || "");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t.error);
    } finally {
      setLoading(false);
    }
  }, [t.error]);

  useEffect(() => { void loadProfile(); }, [loadProfile]);

  function signOut() {
    localStorage.removeItem("taxiya_session");
    router.replace("/");
  }

  const field = "rounded-xl border border-[#F2E7E3] bg-[#FFFDFB] px-4 py-3 text-sm";
  return (
    <main className="min-h-screen bg-[#FFFDFB] px-5 py-8 text-[#28191A] sm:py-12">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="text-lg font-black tracking-[0.17em] text-[#AA151B]">TAXIYA</Link>
          <Link href="/" className="text-sm font-bold text-[#AA151B] hover:underline">← {t.home}</Link>
        </header>
        <div className="mt-9">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#AA151B]">TAXIYA · España</p>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl">{t.title}</h1>
          <p className="mt-2 text-sm text-[#625B5B]">{t.subtitle}</p>
        </div>

        {loading ? <p className="mt-8 rounded-2xl border border-[#F2E7E3] bg-white p-6 text-sm">{t.loading}</p> : !profile ? (
          <section className="mt-8 rounded-3xl border border-[#F2E7E3] bg-white p-7">
            <p className="text-base font-bold">{message || t.signIn}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/login" className="rounded-xl bg-[#AA151B] px-5 py-3 text-sm font-extrabold text-white">{t.signInLink}</Link>
              <Link href="/register" className="rounded-xl border border-[#F1BF00] px-5 py-3 text-sm font-extrabold text-[#AA151B]">{t.register}</Link>
            </div>
          </section>
        ) : (
          <>
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F1BF00] p-5">
              <div><p className="text-lg font-black">{profile.full_name}</p><p className="mt-1 text-xs font-semibold text-[#625B5B]">{email}</p></div>
              <span className="rounded-full bg-white px-3 py-2 text-xs font-extrabold text-[#AA151B]">{profile.role === "driver" ? t.driver : t.passenger}</span>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <section className="rounded-3xl border border-[#F2E7E3] bg-white p-6">
                <h2 className="text-lg font-black">{t.profile}</h2>
                <dl className="mt-5 grid gap-3 text-sm">
                  <div className="flex justify-between gap-4"><dt className="text-[#756B6B]">{t.name}</dt><dd className="text-right font-bold">{profile.full_name}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-[#756B6B]">{t.email}</dt><dd className="break-all text-right font-bold">{email || "—"}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-[#756B6B]">{t.phone}</dt><dd className="text-right font-bold">{profile.phone || "—"}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-[#756B6B]">{t.city}</dt><dd className="text-right font-bold">{profile.city}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-[#756B6B]">{t.role}</dt><dd className="text-right font-bold">{profile.role === "driver" ? t.driver : t.passenger}</dd></div>
                </dl>
                <p className="mt-5 rounded-xl bg-[#FFF8DC] p-3 text-xs leading-5 text-[#756B6B]">{t.notAvailable}: {t.edit}</p>
              </section>

              <section className="rounded-3xl border border-[#F2E7E3] bg-white p-6">
                <h2 className="text-lg font-black">{t.payments}</h2>
                <div className="mt-5 rounded-2xl border border-[#F2E7E3] p-4">
                  <p className="text-sm font-bold">{profile.stripe_default_payment_method_id ? t.cardSaved : t.noCard}</p>
                  <p className="mt-2 text-xs leading-5 text-[#756B6B]">{t.cardPreview}</p>
                </div>
                <h2 className="mt-7 text-lg font-black">{t.rides}</h2>
                <p className="mt-2 text-sm leading-6 text-[#756B6B]">{t.ridesText}</p>
                <Link href="/trips" className="mt-4 inline-flex rounded-xl bg-[#AA151B] px-5 py-3 text-sm font-extrabold text-white">{t.openRides} →</Link>
              </section>
            </div>
            <div className="mt-6 flex justify-end"><button type="button" onClick={signOut} className="rounded-xl border border-[#E5E5E5] bg-white px-5 py-3 text-sm font-bold text-[#AA151B]">{t.logout}</button></div>
          </>
        )}
        {message && profile && <p role="status" className="mt-4 rounded-xl bg-[#FFF1D6] p-4 text-sm">{message}</p>}
      </div>
    </main>
  );
}

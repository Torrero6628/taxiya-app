"use client";

import { launchProvinces as spanishProvinces } from "@/lib/spanish-coverage";

import Link from "next/link";

import { useEffect, useState, type FormEvent } from "react";
import { REFERRAL_STORAGE_KEY } from "@/app/driver/ReferralClaim";
import { TAXIYA_LANGUAGES, type TaxiyaLanguage, useTaxiyaLanguage } from "@/lib/use-taxiya-language";
import { useRouter } from "next/navigation";

type Role = "passenger" | "driver";
type Service = "taxi" | "vtc";
const words = {
  es: { permitVerification: "Tras registrarte, sube el permiso oficial y los documentos. TAXIYA comprobará los datos y la vigencia antes de activar el vehículo.", title: "Únete a TAXIYA", subtitle: "Una cuenta para moverte o conducir por España.", passenger: "Pasajero", driver: "Conductor", name: "Nombre completo", phone: "Teléfono", email: "Correo electrónico", password: "Contraseña (mínimo 8 caracteres)", city: "Ciudad", service: "Tipo de servicio", taxi: "Taxi", vtc: "VTC", make: "Marca del vehículo", model: "Modelo", plate: "Matrícula", permit: "Número de licencia / autorización", serviceProvince: "Provincia donde está autorizada la licencia", submit: "Crear cuenta", back: "Volver al inicio", signIn: "Iniciar sesión", missing: "Completa todos los campos obligatorios.", config: "Falta configurar Supabase. Añade NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local.", success: "Cuenta creada. Revisa tu correo para confirmar el registro.", signed: "Cuenta creada y vehículo enviado para verificación.", error: "No se pudo completar el registro.", cardLater: "Tu cuenta se ha creado, pero no se pudo abrir ahora la configuración de la tarjeta. Puedes continuar e iniciar sesión; podrás añadir la tarjeta más tarde.", connectionError: "No se pudo conectar con TAXIYA. Comprueba tu conexión e inténtalo de nuevo." },
  en: { permitVerification: "After registration, upload your official permit and documents. TAXIYA will verify the details and validity before activating your vehicle.", title: "Join TAXIYA", subtitle: "One account to ride or drive across Spain.", passenger: "Passenger", driver: "Driver", name: "Full name", phone: "Phone", email: "Email address", password: "Password (at least 8 characters)", city: "City", service: "Service type", taxi: "Taxi", vtc: "VTC", make: "Vehicle make", model: "Model", plate: "License plate", permit: "Licence / permit number", serviceProvince: "Province covered by the vehicle permit", submit: "Create account", back: "Back to home", signIn: "Sign in", missing: "Please complete all required fields.", config: "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.", success: "Account created. Check your email to confirm registration.", signed: "Account created and vehicle submitted for verification.", error: "Registration could not be completed.", cardLater: "Your account was created, but card setup could not be opened now. You can continue and sign in; you can add a card later.", connectionError: "Could not connect to TAXIYA. Check your connection and try again." },
  ru: { permitVerification: "После регистрации загрузи официальное разрешение и документы. TAXIYA проверит данные и срок действия до активации автомобиля.", title: "Присоединяйся к TAXIYA", subtitle: "Один аккаунт для поездок и работы водителем по Испании.", passenger: "Пассажир", driver: "Водитель", name: "Имя и фамилия", phone: "Телефон", email: "Электронная почта", password: "Пароль (минимум 8 символов)", city: "Город", service: "Тип услуги", taxi: "Такси", vtc: "VTC", make: "Марка автомобиля", model: "Модель", plate: "Госномер", permit: "Номер лицензии / разрешения", serviceProvince: "Провинция действия лицензии", submit: "Создать аккаунт", back: "На главную", signIn: "Войти", missing: "Заполни обязательные поля.", config: "Supabase пока не настроен. Добавь NEXT_PUBLIC_SUPABASE_URL и NEXT_PUBLIC_SUPABASE_ANON_KEY в .env.local.", success: "Аккаунт создан. Проверь почту и подтверди регистрацию.", signed: "Аккаунт создан, автомобиль отправлен на проверку.", error: "Не удалось завершить регистрацию.", cardLater: "Аккаунт создан, но сейчас не удалось открыть добавление карты. Можешь продолжить и войти в аккаунт; карту добавишь позже.", connectionError: "Не удалось подключиться к TAXIYA. Проверь интернет и попробуй ещё раз." },
  fr: { permitVerification: "Après l’inscription, déposez votre autorisation officielle et vos documents. TAXIYA vérifiera les données et la validité avant d’activer le véhicule.", title: "Rejoindre TAXIYA", subtitle: "Un compte pour voyager ou conduire partout en Espagne.", passenger: "Passager", driver: "Chauffeur", name: "Nom complet", phone: "Téléphone", email: "Adresse e-mail", password: "Mot de passe (8 caractères minimum)", city: "Ville", service: "Type de service", taxi: "Taxi", vtc: "VTC", make: "Marque du véhicule", model: "Modèle", plate: "Immatriculation", permit: "Numéro de licence / autorisation", serviceProvince: "Province couverte par l’autorisation", submit: "Créer un compte", back: "Retour à l'accueil", signIn: "Se connecter", missing: "Veuillez remplir les champs obligatoires.", config: "Supabase n'est pas configuré. Ajoutez NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY dans .env.local.", success: "Compte créé. Vérifiez votre e-mail pour confirmer l'inscription.", signed: "Compte créé et véhicule envoyé pour vérification.", error: "L'inscription n'a pas abouti.", cardLater: "Votre compte a été créé, mais la configuration de la carte est indisponible pour le moment. Vous pouvez continuer et vous connecter ; vous pourrez ajouter la carte plus tard.", connectionError: "Impossible de se connecter à TAXIYA. Vérifiez votre connexion et réessayez." }, de: {"permitVerification":"Lade nach der Registrierung deine offizielle Lizenz und deine Dokumente hoch. TAXIYA prüft Angaben und Gültigkeit, bevor dein Fahrzeug freigeschaltet wird.","title":"Werde Teil von TAXIYA","subtitle":"Ein Konto zum Mitfahren oder Fahren in ganz Spanien.","passenger":"Fahrgast","driver":"Fahrer","name":"Vollständiger Name","phone":"Telefon","email":"E-Mail-Adresse","password":"Passwort (mindestens 8 Zeichen)","city":"Stadt","service":"Serviceart","taxi":"Taxi","vtc":"VTC","make":"Fahrzeugmarke","model":"Modell","plate":"Kennzeichen","permit":"Lizenz- / Genehmigungsnummer","serviceProvince":"Provinz, für die die Fahrzeuglizenz gilt","submit":"Konto erstellen","back":"Zur Startseite","signIn":"Anmelden","missing":"Bitte fülle alle Pflichtfelder aus.","config":"Supabase ist nicht konfiguriert. Füge NEXT_PUBLIC_SUPABASE_URL und NEXT_PUBLIC_SUPABASE_ANON_KEY zu .env.local hinzu.","success":"Konto erstellt. Prüfe deine E-Mails, um die Registrierung zu bestätigen.","signed":"Konto erstellt und Fahrzeug zur Prüfung eingereicht.","error":"Die Registrierung konnte nicht abgeschlossen werden.","cardLater":"Dein Konto wurde erstellt, aber die Karteneinrichtung konnte gerade nicht geöffnet werden. Du kannst fortfahren und dich anmelden; eine Karte kannst du später hinzufügen.","connectionError":"Keine Verbindung zu TAXIYA. Prüfe deine Verbindung und versuche es erneut."}, it: {"permitVerification":"Dopo la registrazione, carica la licenza ufficiale e i documenti. TAXIYA verificherà dati e validità prima di attivare il veicolo.","title":"Unisciti a TAXIYA","subtitle":"Un solo account per viaggiare o guidare in tutta la Spagna.","passenger":"Passeggero","driver":"Autista","name":"Nome completo","phone":"Telefono","email":"Indirizzo e-mail","password":"Password (almeno 8 caratteri)","city":"Città","service":"Tipo di servizio","taxi":"Taxi","vtc":"VTC","make":"Marca del veicolo","model":"Modello","plate":"Targa","permit":"Numero di licenza / autorizzazione","serviceProvince":"Provincia coperta dalla licenza del veicolo","submit":"Crea account","back":"Torna alla home","signIn":"Accedi","missing":"Compila tutti i campi obbligatori.","config":"Supabase non è configurato. Aggiungi NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY a .env.local.","success":"Account creato. Controlla l'e-mail per confermare la registrazione.","signed":"Account creato e veicolo inviato per la verifica.","error":"Impossibile completare la registrazione.","cardLater":"Il tuo account è stato creato, ma ora non è stato possibile aprire la configurazione della carta. Puoi continuare e accedere; potrai aggiungere una carta più tardi.","connectionError":"Impossibile connettersi a TAXIYA. Controlla la connessione e riprova."}, zh: {"permitVerification":"注册后请上传正式许可证和证件。TAXIYA 核验信息及有效期后才会启用你的车辆。","title":"加入 TAXIYA","subtitle":"一个账户，在全西班牙乘车或开车。","passenger":"乘客","driver":"司机","name":"姓名","phone":"电话","email":"电子邮箱","password":"密码（至少 8 位）","city":"城市","service":"服务类型","taxi":"出租车","vtc":"VTC","make":"车辆品牌","model":"型号","plate":"车牌号","permit":"执照 / 许可证编号","serviceProvince":"车辆许可证覆盖的省份","submit":"创建账户","back":"返回首页","signIn":"登录","missing":"请填写所有必填项。","config":"Supabase 未配置。请在 .env.local 中添加 NEXT_PUBLIC_SUPABASE_URL 和 NEXT_PUBLIC_SUPABASE_ANON_KEY。","success":"账户已创建，请查收邮件确认注册。","signed":"账户已创建，车辆已提交审核。","error":"注册未能完成。","cardLater":"账户已创建，但暂时无法打开银行卡设置。你可以继续登录，稍后再添加银行卡。","connectionError":"无法连接 TAXIYA，请检查网络后重试。"},
} as const;

export default function RegisterPage() {
  const router = useRouter();
  const [language, setLanguage] = useTaxiyaLanguage();
  const [role, setRole] = useState<Role>("passenger");
  const [service, setService] = useState<Service>("taxi");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const t = words[language];
  const existsText: Record<TaxiyaLanguage, string> = {
    es: "Este correo ya está registrado. Inicia sesión o usa «¿Olvidaste tu contraseña?».",
    en: "This email is already registered. Sign in or use “Forgot your password?”.",
    ru: "Эта почта уже зарегистрирована. Войди или нажми «Забыл пароль?».",
    fr: "Cet e-mail est déjà inscrit. Connectez-vous ou utilisez « Mot de passe oublié ? ».",
    de: "Diese E-Mail ist bereits registriert. Melde dich an oder nutze „Passwort vergessen?“.",
    it: "Questa e-mail è già registrata. Accedi o usa «Password dimenticata?».",
    zh: "该邮箱已注册。请直接登录，或使用“忘记密码？”。",
  };

  // Invitation link from a colleague: /register?role=driver&ref=CODE
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = (params.get("ref") || "").trim().toUpperCase();
    const frame = window.requestAnimationFrame(() => {
      if (params.get("role") === "driver" || ref) setRole("driver");
    });
    if (/^[A-Z0-9]{8}$/.test(ref)) {
      try { window.localStorage.setItem(REFERRAL_STORAGE_KEY, ref); } catch { /* ignore */ }
    }
    return () => window.cancelAnimationFrame(frame);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setMessage("");
    const data = new FormData(event.currentTarget);
    const fullName = String(data.get("fullName") || "").trim();
    const phone = String(data.get("phone") || "").trim();
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    const city = String(data.get("city") || "").trim();
    const make = String(data.get("make") || "").trim();
    const model = String(data.get("model") || "").trim();
    const plate = String(data.get("plate") || "").trim().toUpperCase();
    const permit = String(data.get("permit") || "").trim();
    const serviceProvince = String(data.get("serviceProvince") || "").trim();

    if (!fullName || !email || password.length < 8 || !city || (role === "driver" && (!make || !model || !plate || !permit || !serviceProvince))) {
      setMessage(t.missing);
      return;
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      setMessage(t.config);
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(url + "/auth/v1/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: key },
        body: JSON.stringify({
          email, password,
          data: { role, full_name: fullName, phone, city, service_type: role === "driver" ? service : null, vehicle_make: role === "driver" ? make : null, vehicle_model: role === "driver" ? model : null, plate_number: role === "driver" ? plate : null, permit_reference: role === "driver" ? permit : null, service_province: role === "driver" ? serviceProvince : null },
        }),
      });
      const result = await response.json().catch(() => ({})) as {
        msg?: string;
        message?: string;
        error_description?: string;
        error?: string;
        code?: string;
        details?: string;
        hint?: string;
        access_token?: string;
        refresh_token?: string;
        user?: { id?: string; [key: string]: unknown };
        expires_at?: number;
        expires_in?: number;
      };
      if (!response.ok) {
        const diagnostic = [
          result.msg,
          result.message,
          result.error_description,
          result.error,
          result.code,
          result.details,
          result.hint,
        ].filter((value): value is string => typeof value === "string" && value.trim().length > 0);
        const uniqueDiagnostic = [...new Set(diagnostic)];
        const reason = uniqueDiagnostic.length > 0 ? uniqueDiagnostic.join(" · ") : t.error;
        throw new Error(`${reason} (HTTP ${response.status})`);
      }

      // Supabase answers a sign-up for an email that already exists with a user that has no identities.
      const identities = (result as { identities?: unknown }).identities ?? result.user?.identities;
      if (Array.isArray(identities) && identities.length === 0) {
        setMessage(existsText[language]);
        return;
      }

      if (result.access_token && result.user?.id) {
        const expiresAt = typeof result.expires_at === "number"
          ? result.expires_at
          : Math.floor(Date.now() / 1000) + (result.expires_in || 3600);
        localStorage.setItem("taxiya_session", JSON.stringify({ access_token: result.access_token, refresh_token: result.refresh_token, user_id: result.user.id, expires_at: expiresAt }));
        router.push(role === "passenger" ? "/account" : "/");
        return;
      }
      setMessage(role === "driver" ? t.signed : t.success);
    } catch (error) {
      setMessage(error instanceof TypeError ? t.connectionError : error instanceof Error ? error.message : t.error);
    } finally {
      setBusy(false);
    }
  }

  const field = "w-full rounded-xl border border-[#E5E5E5] bg-white px-4 py-3.5 text-sm outline-none transition focus:border-[#AA151B] focus:ring-4 focus:ring-[#AA151B]/10";
  return (
    <main className="min-h-screen bg-white px-5 py-8 text-[#28191A] sm:py-14">
      <div className="mx-auto max-w-xl">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/" className="text-lg font-black tracking-[0.17em] text-[#AA151B]">TAXIYA</Link>
          <div className="flex gap-1 rounded-full border border-[#E5E5E5] bg-white p-1">
            {TAXIYA_LANGUAGES.map((code) => <button key={code} type="button" onClick={() => setLanguage(code)} className={`rounded-full px-3 py-2 text-xs font-extrabold uppercase ${language === code ? "bg-[#AA151B] text-white" : "text-[#625B5B]"}`}>{code}</button>)}
          </div>
        </div>
        <section className="rounded-[2rem] border border-[#E5E5E5] bg-white p-6 shadow-[0_24px_70px_-35px_rgba(135,15,22,0.16)] sm:p-9">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#AA151B]">TAXIYA · España</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight">{t.title}</h1>
          <p className="mt-2 text-sm leading-6 text-[#625B5B]">{t.subtitle}</p>
          <div className="mt-7 grid grid-cols-2 gap-2 rounded-2xl bg-[#F1BF00] p-1.5">
            {(["passenger", "driver"] as const).map((item) => <button key={item} type="button" onClick={() => { setRole(item); setMessage(""); }} className={`rounded-xl px-3 py-3 text-sm font-bold ${role === item ? "bg-[#AA151B] text-white shadow" : "text-[#625B5B]"}`}>{item === "passenger" ? t.passenger : t.driver}</button>)}
          </div>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm font-bold">{t.name}<input className={field + " mt-2"} name="fullName" autoComplete="name" required /></label>
            <label className="block text-sm font-bold">{t.phone}<input className={field + " mt-2"} name="phone" type="tel" autoComplete="tel" /></label>
            <label className="block text-sm font-bold">{t.email}<input className={field + " mt-2"} name="email" type="email" autoComplete="email" required /></label>
            <label className="block text-sm font-bold">{t.password}<input className={field + " mt-2"} name="password" type="password" minLength={8} autoComplete="new-password" required /></label>
            <label className="block text-sm font-bold">{t.city}<input className={field + " mt-2"} name="city" autoComplete="address-level2" required /></label>
            {role === "driver" && <>
              <div className="border-t border-[#E5E5E5] pt-4">
                <p className="mb-3 text-sm font-extrabold">{t.service}</p>
                <div className="grid grid-cols-2 gap-2">
                  {(["taxi", "vtc"] as const).map((item) => <button key={item} type="button" onClick={() => setService(item)} className={`rounded-xl border px-4 py-3 text-sm font-bold ${service === item ? "border-[#AA151B] bg-[#F1BF00] text-[#AA151B]" : "border-[#E5E5E5]"}`}>{item === "taxi" ? t.taxi : t.vtc}</button>)}
                </div>
              </div>
              <label className="block text-sm font-bold">{t.make}<input className={field + " mt-2"} name="make" required /></label>
              <label className="block text-sm font-bold">{t.model}<input className={field + " mt-2"} name="model" required /></label>
              <label className="block text-sm font-bold">{t.plate}<input className={field + " mt-2 uppercase"} name="plate" required /></label>
              <label className="block text-sm font-bold">{t.permit}<input className={field + " mt-2"} name="permit" autoComplete="off" required /></label>
              <label className="block text-sm font-bold">{t.serviceProvince}<select className={field + " mt-2"} name="serviceProvince" autoComplete="address-level1" required defaultValue=""><option value="" disabled>—</option>{spanishProvinces.map((province) => <option key={province} value={province}>{province}</option>)}</select></label>
              <p className="text-xs leading-5 text-[#625B5B]">{t.permitVerification}</p>
            </>}
            <button disabled={busy} type="submit" className="w-full rounded-xl bg-[#AA151B] px-5 py-4 font-extrabold text-white transition hover:bg-[#870F16] disabled:cursor-wait disabled:opacity-60">{busy ? "…" : t.submit} →</button>
            {message && <p role="status" className="rounded-xl bg-[#F1BF00] p-4 text-sm leading-6 text-[#870F16]">{message}</p>}
          </form>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><Link href="/" className="text-sm font-bold text-[#AA151B] hover:underline">← {t.back}</Link><Link href="/login" className="text-sm font-bold text-[#AA151B] hover:underline">{t.signIn}</Link></div>
        </section>
      </div>
    </main>
  );
}

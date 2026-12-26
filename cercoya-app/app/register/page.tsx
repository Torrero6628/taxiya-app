"use client";

import { authErrorText } from "@/lib/friendly-error";
import TaxiyaShell from "../components/TaxiyaShell";
import { launchProvinces as spanishProvinces } from "@/lib/spanish-coverage";

import Link from "next/link";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { VTC_ENABLED } from "@/lib/brand";
import { REFERRAL_STORAGE_KEY } from "@/app/driver/ReferralClaim";
import { type TaxiyaLanguage, useTaxiyaLanguage } from "@/lib/use-taxiya-language";
import { useRouter } from "next/navigation";

type Role = "passenger" | "driver";
type Service = "taxi" | "vtc";
const words = {
  es: { permitVerification: "Tras registrarte, sube el permiso oficial y los documentos. TAXIYA comprobará los datos y la vigencia antes de activar el vehículo.", title: "Únete a TAXIYA", subtitle: "Una cuenta para moverte o conducir por España.", passenger: "Pasajero", driver: "Conductor", name: "Nombre completo", phone: "Teléfono", email: "Correo electrónico", password: "Contraseña (mínimo 8 caracteres)", city: "Ciudad", service: "Tipo de servicio", taxi: "Taxi", vtc: "VTC", make: "Marca del vehículo", model: "Modelo", plate: "Matrícula", permit: "Número de licencia / autorización", serviceProvince: "Provincia donde está autorizada la licencia", submit: "Crear cuenta", back: "Volver al inicio", signIn: "Iniciar sesión", missing: "Completa todos los campos obligatorios.", config: "Falta configurar Supabase. Añade NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local.", success: "Cuenta creada. Revisa tu correo para confirmar el registro.", signed: "Cuenta creada y vehículo enviado para verificación.", error: "No se pudo completar el registro.", cardLater: "Tu cuenta se ha creado, pero no se pudo abrir ahora la configuración de la tarjeta. Puedes continuar e iniciar sesión; podrás añadir la tarjeta más tarde.", connectionError: "No se pudo conectar con TAXIYA. Comprueba tu conexión e inténtalo de nuevo." },
  en: { permitVerification: "After registration, upload your official permit and documents. TAXIYA will verify the details and validity before activating your vehicle.", title: "Join TAXIYA", subtitle: "One account to ride or drive across Spain.", passenger: "Passenger", driver: "Driver", name: "Full name", phone: "Phone", email: "Email address", password: "Password (at least 8 characters)", city: "City", service: "Service type", taxi: "Taxi", vtc: "VTC", make: "Vehicle make", model: "Model", plate: "License plate", permit: "Licence / permit number", serviceProvince: "Province covered by the vehicle permit", submit: "Create account", back: "Back to home", signIn: "Sign in", missing: "Please complete all required fields.", config: "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.", success: "Account created. Check your email to confirm registration.", signed: "Account created and vehicle submitted for verification.", error: "Registration could not be completed.", cardLater: "Your account was created, but card setup could not be opened now. You can continue and sign in; you can add a card later.", connectionError: "Could not connect to TAXIYA. Check your connection and try again." },
  ru: { permitVerification: "После регистрации загрузи официальное разрешение и документы. TAXIYA проверит данные и срок действия до активации автомобиля.", title: "Присоединяйся к TAXIYA", subtitle: "Один аккаунт для поездок и работы водителем по Испании.", passenger: "Пассажир", driver: "Водитель", name: "Имя и фамилия", phone: "Телефон", email: "Электронная почта", password: "Пароль (минимум 8 символов)", city: "Город", service: "Тип услуги", taxi: "Такси", vtc: "VTC", make: "Марка автомобиля", model: "Модель", plate: "Госномер", permit: "Номер лицензии / разрешения", serviceProvince: "Провинция действия лицензии", submit: "Создать аккаунт", back: "На главную", signIn: "Войти", missing: "Заполни обязательные поля.", config: "Supabase пока не настроен. Добавь NEXT_PUBLIC_SUPABASE_URL и NEXT_PUBLIC_SUPABASE_ANON_KEY в .env.local.", success: "Аккаунт создан. Проверь почту и подтверди регистрацию.", signed: "Аккаунт создан, автомобиль отправлен на проверку.", error: "Не удалось завершить регистрацию.", cardLater: "Аккаунт создан, но сейчас не удалось открыть добавление карты. Можешь продолжить и войти в аккаунт; карту добавишь позже.", connectionError: "Не удалось подключиться к TAXIYA. Проверь интернет и попробуй ещё раз." },
  fr: { permitVerification: "Après l’inscription, déposez votre autorisation officielle et vos documents. TAXIYA vérifiera les données et la validité avant d’activer le véhicule.", title: "Rejoindre TAXIYA", subtitle: "Un compte pour voyager ou conduire partout en Espagne.", passenger: "Passager", driver: "Chauffeur", name: "Nom complet", phone: "Téléphone", email: "Adresse e-mail", password: "Mot de passe (8 caractères minimum)", city: "Ville", service: "Type de service", taxi: "Taxi", vtc: "VTC", make: "Marque du véhicule", model: "Modèle", plate: "Immatriculation", permit: "Numéro de licence / autorisation", serviceProvince: "Province couverte par l’autorisation", submit: "Créer un compte", back: "Retour à l'accueil", signIn: "Se connecter", missing: "Veuillez remplir les champs obligatoires.", config: "Supabase n'est pas configuré. Ajoutez NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY dans .env.local.", success: "Compte créé. Vérifiez votre e-mail pour confirmer l'inscription.", signed: "Compte créé et véhicule envoyé pour vérification.", error: "L'inscription n'a pas abouti.", cardLater: "Votre compte a été créé, mais la configuration de la carte est indisponible pour le moment. Vous pouvez continuer et vous connecter ; vous pourrez ajouter la carte plus tard.", connectionError: "Impossible de se connecter à TAXIYA. Vérifiez votre connexion et réessayez." }, de: {"permitVerification":"Lade nach der Registrierung deine offizielle Lizenz und deine Dokumente hoch. TAXIYA prüft Angaben und Gültigkeit, bevor dein Fahrzeug freigeschaltet wird.","title":"Werde Teil von TAXIYA","subtitle":"Ein Konto zum Mitfahren oder Fahren in ganz Spanien.","passenger":"Fahrgast","driver":"Fahrer","name":"Vollständiger Name","phone":"Telefon","email":"E-Mail-Adresse","password":"Passwort (mindestens 8 Zeichen)","city":"Stadt","service":"Serviceart","taxi":"Taxi","vtc":"VTC","make":"Fahrzeugmarke","model":"Modell","plate":"Kennzeichen","permit":"Lizenz- / Genehmigungsnummer","serviceProvince":"Provinz, für die die Fahrzeuglizenz gilt","submit":"Konto erstellen","back":"Zur Startseite","signIn":"Anmelden","missing":"Bitte fülle alle Pflichtfelder aus.","config":"Supabase ist nicht konfiguriert. Füge NEXT_PUBLIC_SUPABASE_URL und NEXT_PUBLIC_SUPABASE_ANON_KEY zu .env.local hinzu.","success":"Konto erstellt. Prüfe deine E-Mails, um die Registrierung zu bestätigen.","signed":"Konto erstellt und Fahrzeug zur Prüfung eingereicht.","error":"Die Registrierung konnte nicht abgeschlossen werden.","cardLater":"Dein Konto wurde erstellt, aber die Karteneinrichtung konnte gerade nicht geöffnet werden. Du kannst fortfahren und dich anmelden; eine Karte kannst du später hinzufügen.","connectionError":"Keine Verbindung zu TAXIYA. Prüfe deine Verbindung und versuche es erneut."}, it: {"permitVerification":"Dopo la registrazione, carica la licenza ufficiale e i documenti. TAXIYA verificherà dati e validità prima di attivare il veicolo.","title":"Unisciti a TAXIYA","subtitle":"Un solo account per viaggiare o guidare in tutta la Spagna.","passenger":"Passeggero","driver":"Autista","name":"Nome completo","phone":"Telefono","email":"Indirizzo e-mail","password":"Password (almeno 8 caratteri)","city":"Città","service":"Tipo di servizio","taxi":"Taxi","vtc":"VTC","make":"Marca del veicolo","model":"Modello","plate":"Targa","permit":"Numero di licenza / autorizzazione","serviceProvince":"Provincia coperta dalla licenza del veicolo","submit":"Crea account","back":"Torna alla home","signIn":"Accedi","missing":"Compila tutti i campi obbligatori.","config":"Supabase non è configurato. Aggiungi NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY a .env.local.","success":"Account creato. Controlla l'e-mail per confermare la registrazione.","signed":"Account creato e veicolo inviato per la verifica.","error":"Impossibile completare la registrazione.","cardLater":"Il tuo account è stato creato, ma ora non è stato possibile aprire la configurazione della carta. Puoi continuare e accedere; potrai aggiungere una carta più tardi.","connectionError":"Impossibile connettersi a TAXIYA. Controlla la connessione e riprova."}, zh: {"permitVerification":"注册后请上传正式许可证和证件。TAXIYA 核验信息及有效期后才会启用你的车辆。","title":"加入 TAXIYA","subtitle":"一个账户，在全西班牙乘车或开车。","passenger":"乘客","driver":"司机","name":"姓名","phone":"电话","email":"电子邮箱","password":"密码（至少 8 位）","city":"城市","service":"服务类型","taxi":"出租车","vtc":"VTC","make":"车辆品牌","model":"型号","plate":"车牌号","permit":"执照 / 许可证编号","serviceProvince":"车辆许可证覆盖的省份","submit":"创建账户","back":"返回首页","signIn":"登录","missing":"请填写所有必填项。","config":"Supabase 未配置。请在 .env.local 中添加 NEXT_PUBLIC_SUPABASE_URL 和 NEXT_PUBLIC_SUPABASE_ANON_KEY。","success":"账户已创建，请查收邮件确认注册。","signed":"账户已创建，车辆已提交审核。","error":"注册未能完成。","cardLater":"账户已创建，但暂时无法打开银行卡设置。你可以继续登录，稍后再添加银行卡。","connectionError":"无法连接 TAXIYA，请检查网络后重试。"}, nl: { permitVerification: "Upload na het aanmelden je officiële vergunning en documenten. TAXIYA controleert de gegevens en de geldigheid voordat je voertuig wordt geactiveerd.", title: "Kom bij TAXIYA", subtitle: "Eén account om in heel Spanje mee te rijden of zelf te rijden.", passenger: "Passagier", driver: "Chauffeur", name: "Volledige naam", phone: "Telefoon", email: "E-mailadres", password: "Wachtwoord (minstens 8 tekens)", city: "Plaats", service: "Soort dienst", taxi: "Taxi", vtc: "VTC", make: "Merk van het voertuig", model: "Model", plate: "Kenteken", permit: "Vergunningsnummer", serviceProvince: "Provincie van de voertuigvergunning", submit: "Account aanmaken", back: "Terug naar start", signIn: "Inloggen", missing: "Vul alle verplichte velden in.", config: "Supabase is niet ingesteld. Voeg NEXT_PUBLIC_SUPABASE_URL en NEXT_PUBLIC_SUPABASE_ANON_KEY toe aan .env.local.", success: "Account aangemaakt. Bevestig je aanmelding via de e-mail die we hebben gestuurd.", signed: "Account aangemaakt en voertuig ter controle verstuurd.", error: "De aanmelding kon niet worden afgerond.", cardLater: "Je account is aangemaakt, maar het instellen van de kaart kon nu niet worden geopend. Je kunt doorgaan en inloggen; een kaart kun je later toevoegen.", connectionError: "Geen verbinding met TAXIYA. Controleer je verbinding en probeer het opnieuw." }, no: { permitVerification: "Last opp det offisielle løyvet og dokumentene etter registrering. TAXIYA kontrollerer opplysninger og gyldighet før bilen aktiveres.", title: "Bli med i TAXIYA", subtitle: "Én konto for å reise eller kjøre i hele Spania.", passenger: "Passasjer", driver: "Sjåfør", name: "Fullt navn", phone: "Telefon", email: "E-postadresse", password: "Passord (minst 8 tegn)", city: "By", service: "Type tjeneste", taxi: "Taxi", vtc: "VTC", make: "Bilmerke", model: "Modell", plate: "Registreringsnummer", permit: "Løyvenummer", serviceProvince: "Provinsen løyvet gjelder for", submit: "Opprett konto", back: "Tilbake til forsiden", signIn: "Logg inn", missing: "Fyll inn alle obligatoriske felter.", config: "Supabase er ikke konfigurert. Legg til NEXT_PUBLIC_SUPABASE_URL og NEXT_PUBLIC_SUPABASE_ANON_KEY i .env.local.", success: "Kontoen er opprettet. Bekreft registreringen via e-posten vi sendte.", signed: "Kontoen er opprettet og bilen er sendt til kontroll.", error: "Registreringen kunne ikke fullføres.", cardLater: "Kontoen er opprettet, men kortregistreringen kunne ikke åpnes nå. Du kan fortsette og logge inn, og legge til kort senere.", connectionError: "Fikk ikke kontakt med TAXIYA. Sjekk nettet og prøv igjen." },
} as const;

export default function RegisterPage() {
  const router = useRouter();
  const [language] = useTaxiyaLanguage();
  const [stepIndex, setStepIndex] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);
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
    zh: "该邮箱已注册。请直接登录，或使用“忘记密码？”。", nl: "Dit e-mailadres is al aangemeld. Log in of gebruik ‘Wachtwoord vergeten?’.", no: "Denne e-posten er allerede registrert. Logg inn eller bruk «Glemt passordet?».",
  };

  // Invitation link from a colleague: /register?role=driver&ref=CODE
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = (params.get("ref") || "").trim().toUpperCase();
    const frame = window.requestAnimationFrame(() => {
      if (params.get("role") === "driver" || ref) { setRole("driver"); setStepIndex(1); }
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
throw new Error(authErrorText(result, response.status, language, t.error));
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
        router.push(role === "passenger" ? "/" : "/driver");
        return;
      }
      setMessage(role === "driver" ? t.signed : t.success);
    } catch (error) {
      setMessage(error instanceof TypeError ? t.connectionError : error instanceof Error ? error.message : t.error);
    } finally {
      setBusy(false);
    }
  }

  const field = "mt-2 w-full rounded-2xl border-2 border-[#E3E5EA] bg-white px-4 py-4 text-[18px] font-semibold outline-none placeholder:font-normal placeholder:text-[#9AA0AB]";
  const W = (v: Record<TaxiyaLanguage, string>) => v[language] || v.es;
  const steps: { key: string; title: string; hint: string }[] = [
    { key: "role", title: W({ es: "¿Quién eres?", en: "Who are you?", ru: "Кто ты?", fr: "Qui êtes-vous ?", de: "Wer bist du?", it: "Chi sei?", zh: "你是谁？", nl: "Wie ben je?", no: "Hvem er du?" }), hint: W({ es: "Toca una tarjeta", en: "Tap a card", ru: "Нажми на карточку", fr: "Touchez une carte", de: "Tippe auf eine Karte", it: "Tocca una scheda", zh: "点选一项", nl: "Tik op een kaart", no: "Trykk på et kort" }) },
    { key: "me", title: W({ es: "¿Cómo te llamas?", en: "What's your name?", ru: "Как тебя зовут?", fr: "Comment vous appelez-vous ?", de: "Wie heißt du?", it: "Come ti chiami?", zh: "你叫什么名字？", nl: "Hoe heet je?", no: "Hva heter du?" }), hint: role === "driver" ? W({ es: "Para que el pasajero sepa quién le recoge", en: "So the passenger knows who is picking them up", ru: "Чтобы пассажир знал, кто за ним приедет", fr: "Pour que le passager sache qui vient le chercher", de: "Damit der Fahrgast weiß, wer ihn abholt", it: "Così il passeggero sa chi lo viene a prendere", zh: "让乘客知道谁来接", nl: "Zo weet de passagier wie hem komt ophalen", no: "Så passasjeren vet hvem som henter" }) : W({ es: "Para que el conductor sepa a quién recoge", en: "So the driver knows who to pick up", ru: "Чтобы водитель знал, кого забирает", fr: "Pour que le chauffeur vous reconnaisse", de: "Damit der Fahrer weiß, wen er abholt", it: "Così l'autista sa chi prendere", zh: "让司机知道接谁", nl: "Zo weet de chauffeur wie hij ophaalt", no: "Så sjåføren vet hvem som skal hentes" }) },
    { key: "account", title: W({ es: "Tu cuenta", en: "Your account", ru: "Твой аккаунт", fr: "Votre compte", de: "Dein Konto", it: "Il tuo account", zh: "你的账户", nl: "Jouw account", no: "Kontoen din" }), hint: W({ es: "Con esto entrarás la próxima vez", en: "You'll use this to sign in next time", ru: "С этим ты будешь входить в следующий раз", fr: "Pour vous connecter la prochaine fois", de: "Damit meldest du dich nächstes Mal an", it: "Per accedere la prossima volta", zh: "下次用它登录", nl: "Hiermee log je de volgende keer in", no: "Dette bruker du for å logge inn neste gang" }) },
    ...(role === "driver" ? [
      { key: "car", title: W({ es: "Tu coche", en: "Your car", ru: "Твоя машина", fr: "Votre voiture", de: "Dein Auto", it: "La tua auto", zh: "你的车", nl: "Jouw auto", no: "Bilen din" }), hint: !VTC_ENABLED ? W({ es: "Marca, modelo y matrícula de tu taxi", en: "Make, model and plate of your taxi", ru: "Марка, модель и номер твоего такси", fr: "Marque, modèle et plaque de votre taxi", de: "Marke, Modell und Kennzeichen deines Taxis", it: "Marca, modello e targa del tuo taxi", zh: "你的出租车品牌、型号和车牌", nl: "Merk, model en kenteken van je taxi", no: "Merke, modell og registreringsnummer på taxien" }) : W({ es: "Taxi o VTC, marca, modelo y matrícula", en: "Taxi or VTC, make, model and plate", ru: "Такси или VTC, марка, модель и номер", fr: "Taxi ou VTC, marque, modèle, plaque", de: "Taxi oder VTC, Marke, Modell, Kennzeichen", it: "Taxi o VTC, marca, modello e targa", zh: "出租车或 VTC、品牌、型号和车牌", nl: "Taxi of VTC, merk, model en kenteken", no: "Taxi eller VTC, merke, modell og registreringsnummer" }) },
      { key: "permit", title: W({ es: "Tu licencia", en: "Your licence", ru: "Твоя лицензия", fr: "Votre licence", de: "Deine Lizenz", it: "La tua licenza", zh: "你的营运执照", nl: "Jouw vergunning", no: "Løyvet ditt" }), hint: t.permitVerification },
    ] : []),
  ];
  const last = steps.length - 1;
  const current = Math.min(stepIndex, last);

  function goNext() {
    const box = stepRefs.current[current];
    const inputs = box ? Array.from(box.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select")) : [];
    for (const input of inputs) { if (!input.reportValidity()) return; }
    setMessage("");
    setStepIndex(current + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const next = W({ es: "Siguiente", en: "Next", ru: "Дальше", fr: "Suivant", de: "Weiter", it: "Avanti", zh: "下一步", nl: "Volgende", no: "Neste" });
  const prev = W({ es: "Atrás", en: "Back", ru: "Назад", fr: "Retour", de: "Zurück", it: "Indietro", zh: "返回", nl: "Terug", no: "Tilbake" });
  const stepWord = W({ es: "Paso", en: "Step", ru: "Шаг", fr: "Étape", de: "Schritt", it: "Passo", zh: "步骤", nl: "Stap", no: "Steg" });
  const of = W({ es: "de", en: "of", ru: "из", fr: "sur", de: "von", it: "di", zh: "/", nl: "van", no: "av" });

  return (
    <TaxiyaShell>
      <div className="mx-auto max-w-xl px-1 sm:px-2">
        {/* Progress */}
        <div className="flex items-center justify-between">
          <p className="text-[15px] font-extrabold text-[#5B5F6B]">{stepWord} {current + 1} {of} {steps.length}</p>
          <Link href="/login" className="text-[15px] font-extrabold text-[#14151A] underline decoration-[#E2001A] decoration-[3px] underline-offset-4">{t.signIn}</Link>
        </div>
        <div className="mt-2 flex gap-1.5" aria-hidden="true">
          {steps.map((s, i) => <span key={s.key} className={`h-2 flex-1 rounded-full transition-all duration-500 ${i < current ? "bg-[#E2001A]" : i === current ? "bg-[#FFCC00]" : "bg-[#E3E5EA]"}`} />)}
        </div>

        <h1 key={"h" + current} className="ty-step-in mt-6 text-[34px] font-black leading-tight tracking-[-0.03em]">{steps[current].title}</h1>
        <p key={"p" + current} className="ty-step-in mt-1 text-[17px] leading-snug text-[#5B5F6B]">{steps[current].hint}</p>

        <form onSubmit={submit} className="mt-6" noValidate={false}>
          {/* Step: role */}
          <div ref={(node) => { stepRefs.current[0] = node; }} hidden={steps[current].key !== "role"} className="ty-step-in grid gap-3">
            {(["passenger", "driver"] as const).map((item) => (
              <button key={item} type="button" onClick={() => { setRole(item); setMessage(""); setStepIndex(1); }} className={`flex items-center gap-4 rounded-3xl border-2 p-5 text-left ${role === item ? "border-[#E2001A] bg-[#FFF3C4]" : "border-[#E3E5EA] bg-white"}`}>
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[#E2001A] text-4xl">{item === "passenger" ? "🙋" : "🚖"}</span>
                <span className="flex-1">
                  <span className="block text-[24px] font-black leading-tight">{t[item]}</span>
                  <span className="mt-0.5 block text-[16px] text-[#5B5F6B]">{item === "passenger"
                    ? W({ es: "Quiero pedir taxis", en: "I want to book rides", ru: "Хочу заказывать такси", fr: "Je veux commander des taxis", de: "Ich will Fahrten bestellen", it: "Voglio prenotare corse", zh: "我要叫车", nl: "Ik wil ritten bestellen", no: "Jeg vil bestille turer" })
                    : W({ es: "Quiero trabajar con mi coche", en: "I want to drive and earn", ru: "Хочу работать на своей машине", fr: "Je veux conduire et gagner", de: "Ich will fahren und verdienen", it: "Voglio guidare e guadagnare", zh: "我要开车赚钱", nl: "Ik wil rijden en verdienen", no: "Jeg vil kjøre og tjene penger" })}</span>
                </span>
                <span aria-hidden="true" className="text-3xl text-[#14151A]">›</span>
              </button>
            ))}
          </div>

          {/* Step: me */}
          <div ref={(node) => { stepRefs.current[1] = node; }} hidden={steps[current].key !== "me"} className="ty-step-in space-y-5">
            <label className="block text-[16px] font-extrabold">{t.name}<input className={field} name="fullName" autoComplete="name" required /></label>
            <label className="block text-[16px] font-extrabold">{t.phone}<input className={field} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+34 600 000 000" required={role === "driver"} /></label>
          </div>

          {/* Step: account */}
          <div ref={(node) => { stepRefs.current[2] = node; }} hidden={steps[current].key !== "account"} className="ty-step-in space-y-5">
            <label className="block text-[16px] font-extrabold">{t.email}<input className={field} name="email" type="email" inputMode="email" autoComplete="email" required placeholder="nombre@correo.com" /></label>
            <label className="block text-[16px] font-extrabold">{t.password}
              <span className="relative block">
                <input className={field + " pr-24"} name="password" type={showPassword ? "text" : "password"} minLength={8} autoComplete="new-password" required />
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-2 top-1/2 mt-1 h-11 -translate-y-1/2 rounded-xl bg-[#F1F2F5] px-3 text-[14px] font-extrabold">{showPassword ? "🙈" : "👁"}</button>
              </span>
            </label>
            <label className="block text-[16px] font-extrabold">{t.city}<input className={field} name="city" autoComplete="address-level2" required /></label>
          </div>

          {role === "driver" && <>
            {/* Step: car */}
            <div ref={(node) => { stepRefs.current[3] = node; }} hidden={steps[current].key !== "car"} className="ty-step-in space-y-5">
              <div className={VTC_ENABLED ? "grid grid-cols-2 gap-3" : "grid grid-cols-1"}>
                {(VTC_ENABLED ? (["taxi", "vtc"] as const) : (["taxi"] as const)).map((item) => <button key={item} type="button" onClick={() => setService(item)} className={`min-h-[64px] rounded-2xl border-2 text-[20px] font-black ${service === item ? "border-[#14151A] bg-[#FFCC00] text-[#111]" : "border-[#E3E5EA] bg-white text-[#5B5F6B]"}`}>{t[item]}</button>)}
              </div>
              <label className="block text-[16px] font-extrabold">{t.make}<input className={field} name="make" required placeholder="Toyota" /></label>
              <label className="block text-[16px] font-extrabold">{t.model}<input className={field} name="model" required placeholder="Corolla" /></label>
              <label className="block text-[16px] font-extrabold">{t.plate}<input className={field + " uppercase tracking-widest"} name="plate" required placeholder="1234 ABC" /></label>
            </div>
            {/* Step: permit */}
            <div ref={(node) => { stepRefs.current[4] = node; }} hidden={steps[current].key !== "permit"} className="ty-step-in space-y-5">
              <label className="block text-[16px] font-extrabold">{t.permit}<input className={field} name="permit" autoComplete="off" required /></label>
              <label className="block text-[16px] font-extrabold">{t.serviceProvince}<select className={field} name="serviceProvince" autoComplete="address-level1" required defaultValue=""><option value="" disabled>—</option>{spanishProvinces.map((province) => <option key={province} value={province}>{province}</option>)}</select></label>
            </div>
          </>}

          {message && <p role="status" className="ty-pop mt-5 flex gap-3 rounded-2xl bg-[#FFF4D1] p-4 text-[16px] font-semibold leading-6 text-[#5A3B00]"><span aria-hidden="true">💡</span><span>{message}</span></p>}

          {current > 0 && (
            <div className="mt-7 grid grid-cols-[auto_1fr] gap-2">
              <button type="button" onClick={() => setStepIndex(current - 1)} className="ty-btn ty-btn-ghost !min-h-[62px] px-5 text-[16px]">← {prev}</button>
              {current < last
                ? <button type="button" onClick={goNext} className="ty-btn ty-btn-primary !min-h-[62px] text-[19px]">{next} →</button>
                : <button disabled={busy} type="submit" className="ty-btn ty-btn-primary !min-h-[62px] text-[19px]">{busy ? <span className="h-6 w-6 animate-spin rounded-full border-[3px] border-[#111]/25 border-t-[#111]" /> : "✓ " + t.submit}</button>}
            </div>
          )}
        </form>
        <Link href="/" className="mt-8 inline-block text-[15px] font-bold text-[#5B5F6B]">← {t.back}</Link>
      </div>
    </TaxiyaShell>
  );
}

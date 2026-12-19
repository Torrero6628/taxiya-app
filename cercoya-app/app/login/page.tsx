"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { useRef, useState, type FormEvent } from "react";
import { TAXIYA_LANGUAGES, type TaxiyaLanguage, pick, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

const messages = {
  es: { title: "Inicia sesión", email: "Correo electrónico", password: "Contraseña", submit: "Entrar", back: "Volver a TAXIYA", missing: "Introduce tu correo y contraseña.", error: "No se pudo iniciar sesión.", success: "Sesión iniciada. Ya puedes solicitar un viaje.", cardLater: "Has iniciado sesión, pero ahora no se pudo abrir la configuración de la tarjeta. Puedes añadirla más tarde.", forgot:"¿Olvidaste tu contraseña?", connectionError: "No se pudo conectar con TAXIYA. Comprueba tu conexión e inténtalo de nuevo." },
  en: { title: "Sign in", email: "Email address", password: "Password", submit: "Sign in", back: "Back to TAXIYA", missing: "Enter your email and password.", error: "Could not sign in.", success: "Signed in. You can now request a ride.", cardLater: "You are signed in, but card setup could not be opened now. You can add your card later.", forgot:"Forgot your password?", connectionError: "Could not connect to TAXIYA. Check your connection and try again." },
  ru: { title: "Вход в аккаунт", email: "Электронная почта", password: "Пароль", submit: "Войти", back: "На главную TAXIYA", missing: "Введи почту и пароль.", error: "Не удалось войти.", success: "Вход выполнен. Теперь можно заказать поездку.", cardLater: "Вход выполнен, но сейчас не удалось открыть настройку карты. Её можно добавить позже.", forgot:"Забыли пароль?", connectionError: "Не удалось подключиться к TAXIYA. Проверь интернет и попробуй ещё раз." },
  fr: { title: "Connexion", email: "Adresse e-mail", password: "Mot de passe", submit: "Se connecter", back: "Retour à TAXIYA", missing: "Saisissez votre e-mail et votre mot de passe.", error: "Connexion impossible.", success: "Connexion réussie. Vous pouvez demander un trajet.", cardLater: "Vous êtes connecté, mais la configuration de la carte est indisponible pour le moment. Vous pourrez l’ajouter plus tard.", forgot:"Mot de passe oublié ?", connectionError: "Impossible de se connecter à TAXIYA. Vérifiez votre connexion et réessayez." }, de: {"title":"Anmelden","email":"E-Mail-Adresse","password":"Passwort","submit":"Anmelden","back":"Zurück zu TAXIYA","missing":"Gib deine E-Mail und dein Passwort ein.","error":"Anmeldung fehlgeschlagen.","success":"Angemeldet. Du kannst jetzt eine Fahrt anfordern.","cardLater":"Du bist angemeldet, aber die Karteneinrichtung konnte gerade nicht geöffnet werden. Du kannst deine Karte später hinzufügen.","forgot":"Passwort vergessen?","connectionError":"Keine Verbindung zu TAXIYA. Prüfe deine Verbindung und versuche es erneut."}, it: {"title":"Accedi","email":"Indirizzo e-mail","password":"Password","submit":"Accedi","back":"Torna a TAXIYA","missing":"Inserisci e-mail e password.","error":"Accesso non riuscito.","success":"Accesso effettuato. Ora puoi richiedere una corsa.","cardLater":"Hai effettuato l'accesso, ma ora non è stato possibile aprire la configurazione della carta. Potrai aggiungerla più tardi.","forgot":"Password dimenticata?","connectionError":"Impossibile connettersi a TAXIYA. Controlla la connessione e riprova."}, zh: {"title":"登录","email":"电子邮箱","password":"密码","submit":"登录","back":"返回 TAXIYA","missing":"请输入邮箱和密码。","error":"登录失败。","success":"已登录，现在可以叫车了。","cardLater":"你已登录，但暂时无法打开银行卡设置，可稍后添加。","forgot":"忘记密码？","connectionError":"无法连接 TAXIYA，请检查网络后重试。"},
} as const;

export default function LoginPage() {
  const router = useRouter();
  const [language, setLanguage] = useTaxiyaLanguage();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const t = messages[language];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setMessage("");
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    if (!email || !password) { setMessage(t.missing); return; }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) { setMessage(pick(language, { es: "Supabase no está configurado.", en: "Supabase is not configured.", ru: "Supabase не настроен.", fr: "Supabase n’est pas configuré.", de: "Supabase ist nicht konfiguriert.", it: "Supabase non è configurato.", zh: "Supabase 未配置。" })); return; }

    submitting.current = true;
    setBusy(true);
    try {
      const response = await fetch(url + "/auth/v1/token?grant_type=password", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: key },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok || !result.access_token || !result.user?.id) {
        const code = String(result.error_code || result.code || "");
        const raw = String(result.msg || result.message || result.error_description || "");
        if (code === "invalid_credentials" || /invalid login credentials/i.test(raw)) {
          throw new Error(pick(language, {
            es: "Correo o contraseña incorrectos. Si aún no tienes cuenta, regístrate primero.",
            en: "Wrong email or password. If you don't have an account yet, sign up first.",
            ru: "Неверная почта или пароль. Если аккаунта ещё нет, сначала зарегистрируйся.",
            fr: "E-mail ou mot de passe incorrect. Si vous n’avez pas encore de compte, inscrivez-vous d’abord.",
            de: "E-Mail oder Passwort falsch. Wenn du noch kein Konto hast, registriere dich zuerst.",
            it: "E-mail o password errate. Se non hai ancora un account, registrati prima.",
            zh: "邮箱或密码错误。如果还没有账户，请先注册。",
          }));
        }
        if (code === "email_not_confirmed" || /email not confirmed/i.test(raw)) {
          throw new Error(pick(language, {
            es: "Confirma primero tu correo: abre el enlace del e-mail que te enviamos.",
            en: "Please confirm your email first: open the link in the email we sent you.",
            ru: "Сначала подтверди почту: открой ссылку из письма, которое мы отправили.",
            fr: "Confirmez d’abord votre e-mail : ouvrez le lien de l’e-mail envoyé.",
            de: "Bestätige zuerst deine E-Mail: Öffne den Link in der gesendeten E-Mail.",
            it: "Conferma prima la tua e-mail: apri il link nell’e-mail che ti abbiamo inviato.",
            zh: "请先确认邮箱：打开我们发送的邮件中的链接。",
          }));
        }
        throw new Error(raw || t.error);
      }
      const expiresAt = typeof result.expires_at === "number"
        ? result.expires_at
        : Math.floor(Date.now() / 1000) + (result.expires_in || 3600);
      localStorage.setItem("taxiya_session", JSON.stringify({
        access_token: result.access_token,
        refresh_token: result.refresh_token,
        user_id: result.user.id,
        expires_at: expiresAt,
      }));
      setMessage(t.success);
      router.push("/account");
    } catch (error) {
      setMessage(error instanceof TypeError ? t.connectionError : error instanceof Error ? error.message : t.error);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const field = "w-full rounded-xl border border-[#E5E5E5] bg-white px-4 py-3.5 text-sm outline-none transition focus:border-[#AA151B] focus:ring-4 focus:ring-[#AA151B]/10";
  return (
    <main className="min-h-screen bg-white px-5 py-10 text-[#28191A] sm:py-16">
      <section className="mx-auto max-w-md rounded-[2rem] border border-[#E5E5E5] bg-white p-7 shadow-[0_24px_70px_-35px_rgba(135,15,22,0.16)] sm:p-9">
        <div className="mb-7 flex items-center justify-between">
          <Link href="/" className="text-lg font-black tracking-[0.17em] text-[#AA151B]">TAXIYA</Link>
          <div className="flex gap-1 rounded-full border border-[#E5E5E5] bg-white p-1">
            {TAXIYA_LANGUAGES.map((code) => <button key={code} type="button" onClick={() => setLanguage(code)} className={`rounded-full px-3 py-2 text-xs font-extrabold uppercase ${language === code ? "bg-[#AA151B] text-white" : "text-[#625B5B]"}`}>{code}</button>)}
          </div>
        </div>
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#AA151B]">TAXIYA · España</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight">{t.title}</h1>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <label className="block text-sm font-bold">{t.email}<input className={field + " mt-2"} name="email" type="email" autoComplete="email" required /></label>
          <label className="block text-sm font-bold">{t.password}<input className={field + " mt-2"} name="password" type="password" autoComplete="current-password" required /></label>
          <button disabled={busy} type="submit" className="w-full rounded-xl bg-[#AA151B] px-5 py-4 font-extrabold text-white transition hover:bg-[#870F16] disabled:opacity-60">{busy ? "…" : t.submit} →</button>
          {message && <p role="status" className="rounded-xl bg-[#F1BF00] p-4 text-sm leading-6 text-[#870F16]">{message}</p>}
        </form>
        <div className="mt-6 flex flex-col gap-3"><Link href="/forgot-password" className="text-sm font-bold text-[#AA151B] hover:underline">{t.forgot}</Link><Link href="/" className="inline-block text-sm font-bold text-[#AA151B] hover:underline">← {t.back}</Link></div>
      </section>
    </main>
  );
}

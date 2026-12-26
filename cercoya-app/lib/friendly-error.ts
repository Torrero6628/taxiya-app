import type { TaxiyaLanguage } from "./languages";

/** Text for the person on screen. Browser failures ("Failed to fetch", broken JSON) are English and technical: show our own text instead. */
export function friendlyError(error: unknown, fallback: string) {
  if (error instanceof TypeError || error instanceof SyntaxError || !(error instanceof Error)) return fallback;
  return error.message || fallback;
}

type Texts = Record<TaxiyaLanguage, string>;

const AUTH: Record<"weak" | "wait" | "email" | "exists", Texts> = {
  weak: {
    es: "Esa contraseña es demasiado fácil. Usa al menos 8 caracteres, con letras y números.",
    en: "That password is too easy. Use at least 8 characters, with letters and numbers.",
    ru: "Пароль слишком простой. Нужно минимум 8 символов, буквы и цифры.",
    fr: "Ce mot de passe est trop simple. Utilisez au moins 8 caractères, avec des lettres et des chiffres.",
    de: "Dieses Passwort ist zu einfach. Verwende mindestens 8 Zeichen mit Buchstaben und Zahlen.",
    it: "Questa password è troppo semplice. Usa almeno 8 caratteri, con lettere e numeri.",
    zh: "密码过于简单。请使用至少 8 位，并包含字母和数字。", nl: "Dat wachtwoord is te makkelijk. Gebruik minstens 8 tekens, met letters en cijfers.", no: "Passordet er for enkelt. Bruk minst 8 tegn, med bokstaver og tall.",
  },
  wait: {
    es: "Demasiados intentos seguidos. Espera unos minutos y vuelve a probar.",
    en: "Too many attempts in a row. Wait a few minutes and try again.",
    ru: "Слишком много попыток подряд. Подожди несколько минут и попробуй снова.",
    fr: "Trop de tentatives. Attendez quelques minutes et réessayez.",
    de: "Zu viele Versuche hintereinander. Warte ein paar Minuten und versuche es erneut.",
    it: "Troppi tentativi di seguito. Attendi qualche minuto e riprova.",
    zh: "尝试次数过多，请等待几分钟后再试。", nl: "Te veel pogingen achter elkaar. Wacht een paar minuten en probeer het opnieuw.", no: "For mange forsøk på rad. Vent noen minutter og prøv igjen.",
  },
  email: {
    es: "Ese correo no parece correcto. Revísalo, por favor.",
    en: "That email address does not look right. Please check it.",
    ru: "Похоже, в адресе почты ошибка. Проверь его.",
    fr: "Cette adresse e-mail semble incorrecte. Vérifiez-la.",
    de: "Diese E-Mail-Adresse scheint nicht zu stimmen. Bitte prüfe sie.",
    it: "Questo indirizzo e-mail non sembra corretto. Controllalo.",
    zh: "邮箱地址似乎有误，请检查。", nl: "Dat e-mailadres lijkt niet te kloppen. Controleer het.", no: "E-postadressen ser ikke riktig ut. Sjekk den.",
  },
  exists: {
    es: "Ya hay una cuenta con ese correo. Inicia sesión o recupera la contraseña.",
    en: "There is already an account with that email. Sign in or reset your password.",
    ru: "Аккаунт с такой почтой уже есть. Войди или восстанови пароль.",
    fr: "Un compte existe déjà avec cet e-mail. Connectez-vous ou réinitialisez le mot de passe.",
    de: "Mit dieser E-Mail gibt es schon ein Konto. Melde dich an oder setze das Passwort zurück.",
    it: "Esiste già un account con questa e-mail. Accedi o reimposta la password.",
    zh: "该邮箱已有账户。请登录或重置密码。", nl: "Er is al een account met dat e-mailadres. Log in of herstel je wachtwoord.", no: "Det finnes allerede en konto med den e-posten. Logg inn eller tilbakestill passordet.",
  },
};

/** Sign-in and sign-up answers from the server, in the person's language. */
export function authErrorText(result: Record<string, unknown>, status: number, language: TaxiyaLanguage, fallback: string) {
  const text = [result.error_code, result.code, result.msg, result.message, result.error_description, result.error].filter((v) => typeof v === "string").join(" ").toLowerCase();
  if (/weak_password|password should|password is known|pwned/.test(text)) return AUTH.weak[language];
  if (status === 429 || /rate_limit|rate limit|security purposes/.test(text)) return AUTH.wait[language];
  if (/already_exists|already registered|email_exists/.test(text)) return AUTH.exists[language];
  if (/email_address_invalid|validate email|invalid format|email_address_not_authorized/.test(text)) return AUTH.email[language];
  return fallback;
}

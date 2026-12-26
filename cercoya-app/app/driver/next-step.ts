import type { TaxiyaLanguage } from "@/lib/use-taxiya-language";

export type DriverStepKey =
  | "login" | "vehicle" | "verify" | "online" | "wait" | "offer"
  | "go" | "start" | "completeTaxi" | "completeVtc";

type Step = { n: string; title: string; text: string };

const S: Record<DriverStepKey, Record<TaxiyaLanguage, Step>> = {
  login: {
    es: { n: "1", title: "Inicia sesión", text: "Pulsa el botón rojo y entra con tu correo y contraseña." },
    en: { n: "1", title: "Sign in", text: "Press the red button and sign in with your email and password." },
    ru: { n: "1", title: "Войди в аккаунт", text: "Нажми красную кнопку и войди по почте и паролю." },
    fr: { n: "1", title: "Connectez-vous", text: "Appuyez sur le bouton rouge et entrez votre e-mail et mot de passe." },
    de: { n: "1", title: "Anmelden", text: "Drücke den roten Knopf und melde dich mit E-Mail und Passwort an." },
    it: { n: "1", title: "Accedi", text: "Premi il pulsante rosso e accedi con email e password." },
    zh: { n: "1", title: "登录", text: "点击红色按钮，用邮箱和密码登录。" }, nl: { n: "1", title: "Inloggen", text: "Druk op de rode knop en log in met je e-mailadres en wachtwoord." }, no: { n: "1", title: "Logg inn", text: "Trykk på den røde knappen og logg inn med e-post og passord." },
  },
  vehicle: {
    es: { n: "2", title: "Registra tu vehículo", text: "Pulsa el botón rojo y rellena los datos del coche." },
    en: { n: "2", title: "Register your vehicle", text: "Press the red button and fill in your car details." },
    ru: { n: "2", title: "Зарегистрируй машину", text: "Нажми красную кнопку и заполни данные машины." },
    fr: { n: "2", title: "Enregistrez votre véhicule", text: "Appuyez sur le bouton rouge et remplissez les données du véhicule." },
    de: { n: "2", title: "Fahrzeug registrieren", text: "Drücke den roten Knopf und gib die Fahrzeugdaten ein." },
    it: { n: "2", title: "Registra il veicolo", text: "Premi il pulsante rosso e compila i dati dell’auto." },
    zh: { n: "2", title: "登记车辆", text: "点击红色按钮，填写车辆信息。" }, nl: { n: "2", title: "Meld je voertuig aan", text: "Druk op de rode knop en vul de gegevens van je auto in." }, no: { n: "2", title: "Registrer bilen din", text: "Trykk på den røde knappen og fyll inn opplysninger om bilen." },
  },
  verify: {
    es: { n: "3", title: "Sube tus documentos", text: "Pulsa el botón rojo, sube las fotos de los documentos y espera la verificación. Aquí verás cuándo está aprobado." },
    en: { n: "3", title: "Upload your documents", text: "Press the red button, upload photos of your documents and wait for verification. You will see here when it is approved." },
    ru: { n: "3", title: "Загрузи документы", text: "Нажми красную кнопку, загрузи фото документов и жди проверки. Здесь увидишь, когда одобрят." },
    fr: { n: "3", title: "Envoyez vos documents", text: "Appuyez sur le bouton rouge, envoyez les photos des documents et attendez la vérification. Vous verrez ici quand c’est approuvé." },
    de: { n: "3", title: "Dokumente hochladen", text: "Drücke den roten Knopf, lade Fotos der Dokumente hoch und warte auf die Prüfung. Hier siehst du, wann es freigegeben ist." },
    it: { n: "3", title: "Carica i documenti", text: "Premi il pulsante rosso, carica le foto dei documenti e attendi la verifica. Qui vedrai quando è approvato." },
    zh: { n: "3", title: "上传证件", text: "点击红色按钮，上传证件照片并等待审核。审核通过后会显示在这里。" }, nl: { n: "3", title: "Upload je documenten", text: "Druk op de rode knop, upload foto's van je documenten en wacht op de controle. Hier zie je wanneer alles is goedgekeurd." }, no: { n: "3", title: "Last opp dokumentene dine", text: "Trykk på den røde knappen, last opp bilder av dokumentene og vent på kontroll. Du ser her når alt er godkjent." },
  },
  online: {
    es: { n: "4", title: "Empieza a trabajar", text: "Pulsa «Activar disponibilidad» en tu vehículo y permite la ubicación." },
    en: { n: "4", title: "Start working", text: "Press «Go available» on your vehicle and allow location." },
    ru: { n: "4", title: "Выйди на линию", text: "Нажми «Выйти на линию» у своей машины и разреши геолокацию." },
    fr: { n: "4", title: "Commencez à travailler", text: "Appuyez sur «Activer la disponibilité» et autorisez la localisation." },
    de: { n: "4", title: "Arbeit beginnen", text: "Drücke bei deinem Fahrzeug «Verfügbar werden» und erlaube den Standort." },
    it: { n: "4", title: "Inizia a lavorare", text: "Premi «Diventa disponibile» sul veicolo e consenti la posizione." },
    zh: { n: "4", title: "开始接单", text: "点击车辆上的「开始接单」并允许定位。" }, nl: { n: "4", title: "Begin met werken", text: "Druk bij je voertuig op «Beschikbaar worden» en sta locatie toe." }, no: { n: "4", title: "Begynn å jobbe", text: "Trykk «Bli ledig» på bilen din og gi tilgang til posisjon." },
  },
  wait: {
    es: { n: "5", title: "Espera un pedido", text: "Deja esta página abierta. Cuando llegue un pedido sonará y aparecerá el botón «Aceptar pedido»." },
    en: { n: "5", title: "Wait for a ride", text: "Keep this page open. When a ride arrives you will hear a sound and see «Accept ride»." },
    ru: { n: "5", title: "Жди заказ", text: "Не закрывай эту страницу. Когда придёт заказ, прозвучит сигнал и появится кнопка «Принять заказ»." },
    fr: { n: "5", title: "Attendez une demande", text: "Gardez cette page ouverte. Un son retentira et le bouton «Accepter» apparaîtra." },
    de: { n: "5", title: "Auf eine Fahrt warten", text: "Lass diese Seite offen. Bei einer Anfrage ertönt ein Ton und «Fahrt annehmen» erscheint." },
    it: { n: "5", title: "Attendi una corsa", text: "Lascia aperta questa pagina. All’arrivo di una corsa sentirai un suono e vedrai «Accetta corsa»." },
    zh: { n: "5", title: "等待订单", text: "保持此页面打开。有订单时会响铃并出现「接单」按钮。" }, nl: { n: "5", title: "Wacht op een rit", text: "Houd deze pagina open. Bij een nieuwe rit hoor je een geluid en zie je «Rit accepteren»." }, no: { n: "5", title: "Vent på en tur", text: "Hold siden åpen. Når en tur kommer, hører du en lyd og ser «Godta turen»." },
  },
  offer: {
    es: { n: "!", title: "¡Nuevo pedido!", text: "Tienes 2 minutos. Pulsa «Aceptar pedido» abajo." },
    en: { n: "!", title: "New ride!", text: "You have 2 minutes. Press «Accept ride» below." },
    ru: { n: "!", title: "Новый заказ!", text: "У тебя 2 минуты. Нажми «Принять заказ» ниже." },
    fr: { n: "!", title: "Nouvelle demande !", text: "Vous avez 2 minutes. Appuyez sur «Accepter» ci-dessous." },
    de: { n: "!", title: "Neue Fahrt!", text: "Du hast 2 Minuten. Drücke unten «Fahrt annehmen»." },
    it: { n: "!", title: "Nuova corsa!", text: "Hai 2 minuti. Premi «Accetta corsa» qui sotto." },
    zh: { n: "!", title: "新订单！", text: "你有 2 分钟。点击下方「接单」。" }, nl: { n: "!", title: "Nieuwe rit!", text: "Je hebt 2 minuten. Druk hieronder op «Rit accepteren»." }, no: { n: "!", title: "Ny tur!", text: "Du har 2 minutter. Trykk «Godta turen» under." },
  },
  go: {
    es: { n: "6", title: "Ve a buscar al pasajero", text: "Pulsa «Ir al pasajero» y conduce hasta el punto de recogida." },
    en: { n: "6", title: "Go to the passenger", text: "Press «Head to passenger» and drive to the pickup point." },
    ru: { n: "6", title: "Езжай за пассажиром", text: "Нажми «Еду к пассажиру» и поезжай к месту посадки." },
    fr: { n: "6", title: "Allez chercher le passager", text: "Appuyez sur «Aller au passager» et rendez-vous au point de départ." },
    de: { n: "6", title: "Zum Fahrgast fahren", text: "Drücke «Zum Fahrgast fahren» und fahre zum Abholort." },
    it: { n: "6", title: "Vai dal passeggero", text: "Premi «Vai dal passeggero» e raggiungi il punto di partenza." },
    zh: { n: "6", title: "前往接乘客", text: "点击「前往乘客处」并开到上车点。" }, nl: { n: "6", title: "Ga naar de passagier", text: "Druk op «Naar de passagier rijden» en rijd naar de ophaalplek." }, no: { n: "6", title: "Kjør til passasjeren", text: "Trykk «Kjør til passasjeren» og kjør til hentestedet." },
  },
  start: {
    es: { n: "7", title: "El pasajero sube", text: "Cuando estés en el punto y el pasajero esté en el coche, pulsa «Iniciar viaje»." },
    en: { n: "7", title: "Passenger boards", text: "When you are at the pickup and the passenger is in the car, press «Start ride»." },
    ru: { n: "7", title: "Пассажир садится", text: "Когда ты на месте и пассажир в машине, нажми «Начать поездку»." },
    fr: { n: "7", title: "Le passager monte", text: "Une fois sur place et le passager à bord, appuyez sur «Démarrer le trajet»." },
    de: { n: "7", title: "Fahrgast steigt ein", text: "Wenn du am Abholort bist und der Fahrgast im Auto sitzt, drücke «Fahrt starten»." },
    it: { n: "7", title: "Il passeggero sale", text: "Quando sei sul posto e il passeggero è in auto, premi «Inizia corsa»." },
    zh: { n: "7", title: "乘客上车", text: "到达上车点且乘客上车后，点击「开始行程」。" }, nl: { n: "7", title: "De passagier stapt in", text: "Ben je op de ophaalplek en zit de passagier in de auto? Druk op «Rit starten»." }, no: { n: "7", title: "Passasjeren setter seg inn", text: "Når du er på hentestedet og passasjeren er i bilen, trykk «Start turen»." },
  },
  completeTaxi: {
    es: { n: "8", title: "Fin del viaje", text: "Al llegar, escribe el importe del taxímetro, cobra al pasajero y pulsa «Completar viaje»." },
    en: { n: "8", title: "End of ride", text: "On arrival, type the taximeter amount, take payment and press «Complete ride»." },
    ru: { n: "8", title: "Конец поездки", text: "На месте впиши сумму с таксометра, возьми оплату и нажми «Завершить поездку»." },
    fr: { n: "8", title: "Fin du trajet", text: "À l’arrivée, saisissez le montant du taximètre, encaissez et appuyez sur «Terminer le trajet»." },
    de: { n: "8", title: "Fahrtende", text: "Gib am Ziel den Taxameterbetrag ein, kassiere und drücke «Fahrt beenden»." },
    it: { n: "8", title: "Fine corsa", text: "All’arrivo, inserisci l’importo del tassametro, incassa e premi «Termina corsa»." },
    zh: { n: "8", title: "行程结束", text: "到达后输入计价器金额，收款，然后点击「结束行程」。" }, nl: { n: "8", title: "Einde van de rit", text: "Vul bij aankomst het bedrag van de taximeter in, reken af en druk op «Rit afronden»." }, no: { n: "8", title: "Slutt på turen", text: "Skriv inn beløpet på taksameteret ved ankomst, ta betalt og trykk «Avslutt turen»." },
  },
  completeVtc: {
    es: { n: "8", title: "Fin del viaje", text: "Al llegar, cobra al pasajero y pulsa «Completar viaje»." },
    en: { n: "8", title: "End of ride", text: "On arrival, take payment and press «Complete ride»." },
    ru: { n: "8", title: "Конец поездки", text: "На месте возьми оплату и нажми «Завершить поездку»." },
    fr: { n: "8", title: "Fin du trajet", text: "À l’arrivée, encaissez et appuyez sur «Terminer le trajet»." },
    de: { n: "8", title: "Fahrtende", text: "Kassiere am Ziel und drücke «Fahrt beenden»." },
    it: { n: "8", title: "Fine corsa", text: "All’arrivo, incassa e premi «Termina corsa»." },
    zh: { n: "8", title: "行程结束", text: "到达后收款，然后点击「结束行程」。" }, nl: { n: "8", title: "Einde van de rit", text: "Reken bij aankomst af en druk op «Rit afronden»." }, no: { n: "8", title: "Slutt på turen", text: "Ta betalt ved ankomst og trykk «Avslutt turen»." },
  },
};

export const STEP_WORD: Record<TaxiyaLanguage, string> = { es: "Paso", en: "Step", ru: "Шаг", fr: "Étape", de: "Schritt", it: "Passo", zh: "步骤", nl: "Stap", no: "Steg" };
export const STEP_BUTTON: Record<"login" | "vehicle" | "verify", Record<TaxiyaLanguage, string>> = {
  login: { es: "Iniciar sesión", en: "Sign in", ru: "Войти", fr: "Se connecter", de: "Anmelden", it: "Accedi", zh: "登录", nl: "Inloggen", no: "Logg inn" },
  vehicle: { es: "Registrar vehículo", en: "Register vehicle", ru: "Зарегистрировать машину", fr: "Enregistrer le véhicule", de: "Fahrzeug registrieren", it: "Registra veicolo", zh: "登记车辆", nl: "Voertuig aanmelden", no: "Registrer bil" },
  verify: { es: "Subir documentos", en: "Upload documents", ru: "Загрузить документы", fr: "Envoyer les documents", de: "Dokumente hochladen", it: "Carica documenti", zh: "上传证件", nl: "Documenten uploaden", no: "Last opp dokumenter" },
};

export function driverStep(key: DriverStepKey, lang: TaxiyaLanguage): Step {
  return S[key][lang] || S[key].es;
}

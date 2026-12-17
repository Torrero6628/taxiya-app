"use client";

import { useTaxiyaLanguage, type TaxiyaLanguage } from "@/lib/use-taxiya-language";

type Section = { h: string; p: string[] };
type Copy = { title: string; version: string; controller: string; contact: string; sections: Section[]; closing: string; langLabel: string };

// DRAFT TEXT: must be reviewed and approved by a lawyer before publication (the page stays hidden until approved).
const copy: Record<TaxiyaLanguage, Copy> = {
  es: {
    title: "Política de privacidad", version: "Versión", controller: "Responsable del tratamiento", contact: "Contacto", langLabel: "Idioma",
    sections: [
      { h: "Qué es TAXIYA", p: ["TAXIYA conecta a pasajeros con conductores de taxi y VTC con licencia en España. Esta política explica qué datos tratamos, para qué, durante cuánto tiempo y qué derechos tienes."] },
      { h: "Datos que tratamos", p: [
        "Cuenta: nombre, correo electrónico, teléfono, ciudad, provincia y código postal.",
        "Viajes: puntos de recogida y destino, estado del viaje, importe, valoración de 1 a 5 estrellas y cancelaciones.",
        "Ubicación: ubicación GPS precisa mientras usas la app para pedir un viaje, mostrar taxis disponibles o, si eres conductor, estar disponible o realizar un viaje.",
        "Conductores: documentos del conductor y del vehículo (carnet, certificado de la DGT, ITV, seguro, licencia o autorización y, si el titular de la licencia es otra persona, documentos de ese titular), con su fecha de caducidad y resultado de la revisión.",
        "Pagos: referencias de pago y de cobro. Los datos completos de la tarjeta los gestiona Stripe y no se almacenan en TAXIYA.",
        "Notificaciones: identificador del dispositivo para enviarte avisos del viaje (conductor asignado, conductor llegando, viaje completado, nueva solicitud para conductores).",
        "Soporte: los mensajes que envías a la administración.",
      ] },
      { h: "Para qué los usamos y base jurídica", p: [
        "Gestionar tu cuenta, el viaje y el pago: ejecución del contrato.",
        "Verificar conductores y vehículos, contabilidad y obligaciones de transporte: obligación legal e interés legítimo.",
        "Seguridad de la plataforma, prevención del fraude y spam, y defensa de reclamaciones: interés legítimo.",
        "Ubicación y notificaciones: se activan con el permiso de tu dispositivo, que puedes retirar en cualquier momento en los ajustes.",
      ] },
      { h: "Proveedores que participan", p: ["Para prestar el servicio intervienen proveedores de alojamiento y base de datos (Supabase, Vercel), pagos (Stripe), mapas y rutas, y notificaciones (Google Firebase). Solo reciben los datos necesarios y actúan bajo contrato. Las ubicaciones de tratamiento y garantías de cada proveedor se detallan en la información contractual vigente de TAXIYA."] },
      { h: "Valoraciones y comunicación entre usuarios", p: ["La valoración de un viaje es obligatoria y se asocia al conductor. El conductor ve el punto de recogida exacto del viaje que acepta, no el resto de tus datos de cuenta."] },
      { h: "Conservación", p: ["Conservamos los datos mientras tengas cuenta y, después, durante los plazos exigidos por la normativa fiscal, contable y de transporte y para defender posibles reclamaciones. Los plazos concretos los fija la versión aprobada de esta política."] },
      { h: "Eliminar tu cuenta", p: [
        "Puedes solicitar la eliminación desde Mi cuenta → Eliminar cuenta. La administración la completa en un máximo de 30 días.",
        "Se borran tus datos de perfil, documentos, lugares guardados, posiciones y dispositivos de notificación. Los viajes, pagos y valoraciones se conservan sin tus datos personales porque la ley exige guardar los registros contables.",
        "No se puede eliminar la cuenta mientras haya un viaje en curso.",
      ] },
      { h: "Tus derechos", p: ["Puedes ejercer los derechos de acceso, rectificación, supresión, limitación, portabilidad y oposición escribiendo al contacto indicado arriba. También puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es)."] },
    ],
    closing: "Esta versión debe coincidir con la revisión jurídica, los plazos de conservación y los acuerdos con proveedores.",
  },
  en: {
    title: "Privacy policy", version: "Version", controller: "Data controller", contact: "Contact", langLabel: "Language",
    sections: [
      { h: "What TAXIYA is", p: ["TAXIYA connects passengers with licensed taxi and VTC drivers in Spain. This policy explains what data we process, why, for how long and what rights you have."] },
      { h: "Data we process", p: [
        "Account: name, email, phone, city, province and postal code.",
        "Trips: pickup and destination points, trip status, amount, 1 to 5 star rating and cancellations.",
        "Location: precise GPS location while you use the app to request a trip, see available taxis or, if you are a driver, be available or drive a trip.",
        "Drivers: driver and vehicle documents (driving licence, DGT record, ITV, insurance, licence or authorisation and, if the licence holder is another person, that holder's documents), with expiry dates and review result.",
        "Payments: payment and payout references. Full card data is handled by Stripe and is not stored by TAXIYA.",
        "Notifications: a device identifier to send trip alerts (driver assigned, driver arriving, trip completed, new request for drivers).",
        "Support: messages you send to the administration.",
      ] },
      { h: "Why we use it and legal basis", p: [
        "Managing your account, the trip and the payment: performance of the contract.",
        "Verifying drivers and vehicles, accounting and transport obligations: legal obligation and legitimate interest.",
        "Platform security, fraud and spam prevention, and defence of claims: legitimate interest.",
        "Location and notifications: enabled by your device permission, which you can withdraw at any time in settings.",
      ] },
      { h: "Providers involved", p: ["To provide the service we use hosting and database providers (Supabase, Vercel), payments (Stripe), maps and routing, and notifications (Google Firebase). They receive only the data they need and act under contract. Processing locations and safeguards for each provider are listed in TAXIYA's current contractual information."] },
      { h: "Ratings and communication between users", p: ["Rating a trip is mandatory and is linked to the driver. The driver sees the exact pickup point of the trip they accept, not the rest of your account data."] },
      { h: "Retention", p: ["We keep data while you have an account and afterwards for the periods required by tax, accounting and transport law and to defend possible claims. The exact periods are set by the approved version of this policy."] },
      { h: "Deleting your account", p: [
        "You can request deletion in My account → Delete account. The administration completes it within 30 days.",
        "Your profile data, documents, saved places, positions and notification devices are erased. Trips, payments and ratings are kept without your personal data because the law requires accounting records to be kept.",
        "An account cannot be deleted while a trip is in progress.",
      ] },
      { h: "Your rights", p: ["You can exercise your rights of access, rectification, erasure, restriction, portability and objection by writing to the contact above. You can also complain to the Spanish Data Protection Agency (aepd.es)."] },
    ],
    closing: "This version must match the legal review, retention periods and provider agreements.",
  },
  ru: {
    title: "Политика конфиденциальности", version: "Версия", controller: "Оператор данных", contact: "Контакт", langLabel: "Язык",
    sections: [
      { h: "Что такое TAXIYA", p: ["TAXIYA соединяет пассажиров с лицензированными водителями такси и VTC в Испании. Здесь объясняется, какие данные мы обрабатываем, зачем, как долго и какие у вас права."] },
      { h: "Какие данные мы обрабатываем", p: [
        "Аккаунт: имя, email, телефон, город, провинция и почтовый индекс.",
        "Поездки: точки посадки и назначения, статус поездки, сумма, оценка от 1 до 5 звёзд и отмены.",
        "Геолокация: точная GPS-позиция, пока вы пользуетесь приложением, чтобы заказать поездку, увидеть свободные такси или, если вы водитель, быть на линии или ехать по заказу.",
        "Водители: документы водителя и автомобиля (права, справка DGT, ITV, страховка, лицензия или разрешение и, если владелец лицензии другой человек, документы этого владельца), со сроками действия и результатом проверки.",
        "Платежи: ссылки на платёж и выплату. Полные данные карты обрабатывает Stripe, TAXIYA их не хранит.",
        "Уведомления: идентификатор устройства для сообщений о поездке (водитель назначен, водитель подъезжает, поездка завершена, новый заказ для водителей).",
        "Поддержка: сообщения, которые вы отправляете администрации.",
      ] },
      { h: "Для чего и на каком основании", p: [
        "Ведение аккаунта, поездки и платежа: исполнение договора.",
        "Проверка водителей и автомобилей, бухгалтерия и требования к перевозкам: юридическая обязанность и законный интерес.",
        "Безопасность платформы, защита от мошенничества и спама, защита от претензий: законный интерес.",
        "Геолокация и уведомления: включаются разрешением на устройстве, которое можно отозвать в любой момент в настройках.",
      ] },
      { h: "Участвующие поставщики", p: ["Для работы сервиса используются хостинг и база данных (Supabase, Vercel), платежи (Stripe), карты и маршруты, уведомления (Google Firebase). Они получают только необходимые данные и работают по договору. Места обработки и гарантии каждого поставщика указаны в действующей договорной информации TAXIYA."] },
      { h: "Оценки и связь между пользователями", p: ["Оценка поездки обязательна и относится к водителю. Водитель видит точную точку посадки принятого заказа, остальные данные вашего аккаунта ему не видны."] },
      { h: "Срок хранения", p: ["Данные хранятся, пока у вас есть аккаунт, и затем в сроки, которых требуют налоговое, бухгалтерское и транспортное законодательство, а также для защиты от возможных претензий. Точные сроки задаёт утверждённая версия этой политики."] },
      { h: "Удаление аккаунта", p: [
        "Удаление можно запросить в разделе «Мой аккаунт» → «Удалить аккаунт». Администрация выполняет его не позднее чем за 30 дней.",
        "Данные профиля, документы, сохранённые места, позиции и устройства для уведомлений удаляются. Поездки, платежи и оценки остаются без ваших персональных данных, потому что закон требует хранить бухгалтерские записи.",
        "Аккаунт нельзя удалить, пока идёт поездка.",
      ] },
      { h: "Ваши права", p: ["Вы можете воспользоваться правами на доступ, исправление, удаление, ограничение, переносимость и возражение, написав по контакту выше. Также можно подать жалобу в Испанское агентство по защите данных (aepd.es)."] },
    ],
    closing: "Эта версия должна соответствовать юридической проверке, срокам хранения и договорам с поставщиками.",
  },
  fr: {
    title: "Politique de confidentialité", version: "Version", controller: "Responsable du traitement", contact: "Contact", langLabel: "Langue",
    sections: [
      { h: "Qu'est-ce que TAXIYA", p: ["TAXIYA met en relation des passagers avec des chauffeurs de taxi et de VTC agréés en Espagne. Cette politique explique quelles données nous traitons, pourquoi, pendant combien de temps et quels sont vos droits."] },
      { h: "Données traitées", p: [
        "Compte : nom, e-mail, téléphone, ville, province et code postal.",
        "Courses : points de prise en charge et de destination, statut, montant, note de 1 à 5 étoiles et annulations.",
        "Localisation : position GPS précise lorsque vous utilisez l'application pour demander une course, voir les taxis disponibles ou, si vous êtes chauffeur, être disponible ou effectuer une course.",
        "Chauffeurs : documents du chauffeur et du véhicule (permis, relevé DGT, ITV, assurance, licence ou autorisation et, si le titulaire de la licence est une autre personne, les documents de ce titulaire), avec dates d'expiration et résultat de la vérification.",
        "Paiements : références de paiement et de versement. Les données complètes de la carte sont gérées par Stripe et ne sont pas conservées par TAXIYA.",
        "Notifications : un identifiant d'appareil pour envoyer les alertes de course (chauffeur assigné, chauffeur en approche, course terminée, nouvelle demande pour les chauffeurs).",
        "Assistance : les messages que vous envoyez à l'administration.",
      ] },
      { h: "Finalités et base juridique", p: [
        "Gérer votre compte, la course et le paiement : exécution du contrat.",
        "Vérifier chauffeurs et véhicules, comptabilité et obligations de transport : obligation légale et intérêt légitime.",
        "Sécurité de la plateforme, prévention de la fraude et du spam, défense en cas de réclamation : intérêt légitime.",
        "Localisation et notifications : activées par l'autorisation de votre appareil, que vous pouvez retirer à tout moment dans les réglages.",
      ] },
      { h: "Prestataires impliqués", p: ["Pour fournir le service interviennent des prestataires d'hébergement et de base de données (Supabase, Vercel), de paiement (Stripe), de cartes et d'itinéraires, et de notifications (Google Firebase). Ils ne reçoivent que les données nécessaires et agissent sous contrat. Les lieux de traitement et garanties de chaque prestataire figurent dans les informations contractuelles en vigueur de TAXIYA."] },
      { h: "Notes et communication entre utilisateurs", p: ["La note d'une course est obligatoire et rattachée au chauffeur. Le chauffeur voit le point de prise en charge exact de la course qu'il accepte, pas le reste des données de votre compte."] },
      { h: "Conservation", p: ["Nous conservons les données tant que vous avez un compte, puis pendant les durées exigées par la réglementation fiscale, comptable et des transports et pour défendre d'éventuelles réclamations. Les durées exactes sont fixées par la version approuvée de cette politique."] },
      { h: "Supprimer votre compte", p: [
        "Vous pouvez demander la suppression dans Mon compte → Supprimer le compte. L'administration la traite sous 30 jours maximum.",
        "Vos données de profil, documents, lieux enregistrés, positions et appareils de notification sont effacés. Les courses, paiements et notes sont conservés sans vos données personnelles, car la loi impose de garder les écritures comptables.",
        "Un compte ne peut pas être supprimé pendant une course en cours.",
      ] },
      { h: "Vos droits", p: ["Vous pouvez exercer vos droits d'accès, de rectification, d'effacement, de limitation, de portabilité et d'opposition en écrivant au contact ci-dessus. Vous pouvez aussi saisir l'Agence espagnole de protection des données (aepd.es)."] },
    ],
    closing: "Cette version doit correspondre à la revue juridique, aux durées de conservation et aux accords avec les prestataires.",
  },
};

const languages: Array<[TaxiyaLanguage, string]> = [["es", "ES"], ["en", "EN"], ["ru", "RU"], ["fr", "FR"]];

export default function PrivacyContent({ entity, nif, address, email, version }: { entity: string; nif: string; address: string; email: string; version: string }) {
  const [language, setLanguage] = useTaxiyaLanguage();
  const t = copy[language];
  return (
    <>
      <div className="mt-4 flex items-center gap-2 text-sm" role="group" aria-label={t.langLabel}>
        {languages.map(([code, label]) => (
          <button key={code} type="button" onClick={() => setLanguage(code)} aria-pressed={language === code}
            className={"rounded-lg border px-3 py-1 font-semibold " + (language === code ? "border-taxiya-red bg-taxiya-red text-white" : "border-slate-300 text-slate-700")}>
            {label}
          </button>
        ))}
      </div>
      <h1 className="mt-6 text-3xl font-bold">{t.title}</h1>
      <div className="mt-6 space-y-5 text-sm leading-7 text-slate-700">
        <p><strong>{t.version}:</strong> {version}</p>
        <p><strong>{t.controller}:</strong> {entity}, NIF {nif}, {address}. {t.contact}: {email}.</p>
        {t.sections.map((section) => (
          <section key={section.h} className="space-y-2">
            <h2 className="text-xl font-semibold text-slate-900">{section.h}</h2>
            {section.p.map((line) => <p key={line}>{line}</p>)}
          </section>
        ))}
        <p>{t.closing}</p>
      </div>
    </>
  );
}

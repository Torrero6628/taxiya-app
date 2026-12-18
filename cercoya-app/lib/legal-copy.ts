import { type TaxiyaLanguage } from "./languages";

export type LegalKind = "terms" | "privacy";
type LegalDocument = {
  title: string;
  pending: string;
  intro: string;
  clauses: readonly (readonly [string, string])[];
  outro: string;
};
type LegalLocale = {
  version: string;
  termsOperator: string;
  privacyOperator: string;
  taxId: string;
  contact: string;
  pendingTitle: string;
  pendingEnd: string;
  footer: { label: string; privacy: string; terms: string; support: string };
  terms: LegalDocument;
  privacy: LegalDocument;
};

// Translations of the existing legal drafts, not legal approval.
const legalCopyBase = {
  "es": {
    "version": "Versión",
    "termsOperator": "Operador de la plataforma",
    "privacyOperator": "Responsable del tratamiento",
    "taxId": "NIF",
    "contact": "Contacto",
    "pendingTitle": "Documento pendiente de revisión jurídica y aprobación.",
    "pendingEnd": "No debe activarse el servicio público hasta que este aviso esté completo y aprobado.",
    "footer": {
      "label": "Información legal y atención",
      "privacy": "Privacidad",
      "terms": "Condiciones de uso",
      "support": "Contactar con administración"
    },
    "terms": {
      "intro": "Estas condiciones regulan el acceso a TAXIYA para pasajeros y conductores. La identidad del transportista que presta cada trayecto, el papel jurídico de la plataforma y las condiciones específicas del servicio deben mostrarse antes de confirmar cada reserva.",
      "clauses": [
        [
          "Taxi y VTC son servicios distintos",
          "El servicio Taxi está sujeto a las licencias, tarifas, taxímetro y demás requisitos que resulten aplicables en el municipio y territorio de operación. El servicio VTC requiere autorización vigente y contratación previa; la reserva debe confirmarse antes de iniciar el servicio. Las condiciones territoriales pueden variar."
        ],
        [
          "Reservas y precio",
          "El pasajero debe comprobar los puntos de recogida y destino, el tipo de servicio y el precio o método de cálculo que se muestre antes de confirmar. En VTC, el precio calculado se presenta para su aceptación y tiene una validez limitada. Los servicios no deben ofrecerse en territorios o condiciones para los que el conductor o vehículo no estén autorizados."
        ],
        [
          "Conductores y vehículos",
          "El conductor debe facilitar información exacta y mantener vigentes su permiso de conducir, licencia o autorización de transporte, documentación del vehículo, seguro e ITV, además de los requisitos locales aplicables. La activación depende de la revisión documental y de la aprobación territorial de TAXIYA; el conductor no puede prestar servicios mientras la verificación esté pendiente o suspendida."
        ],
        [
          "Pagos y comisión",
          "Los pagos electrónicos se procesan mediante el proveedor de pagos configurado. El modelo de plataforma previsto aplica una comisión del 5% sobre el importe del viaje completado y asigna el 95% restante al conductor, sujeto a las condiciones fiscales, de facturación y liquidación que se hayan aprobado legalmente. Los importes, impuestos, recibos y posibles cargos deben mostrarse con claridad antes de contratar."
        ],
        [
          "Cancelaciones",
          "La implementación actual prevé una tarifa de cancelación de 5 EUR cuando el pasajero cancela después de que el conductor haya aceptado el servicio o esté en camino. Esta tarifa no debe aplicarse hasta que haya sido aprobada, se muestre claramente antes de reservar y se incluya en las condiciones contractuales aplicables."
        ],
        [
          "Incidencias y reclamaciones",
          "El pasajero y el conductor pueden comunicar incidencias y reclamaciones a {email}. Las políticas de cancelación, devolución, seguros, responsabilidad, facturación y atención al consumidor deben consultarse en la versión contractual completa aplicable al servicio y territorio."
        ]
      ],
      "outro": "Esta versión solo debe publicarse cuando el modelo contractual, la identidad del transportista, las tarifas, los impuestos, las cancelaciones y las obligaciones autonómicas/municipales hayan sido revisados por asesoría jurídica española.",
      "title": "Condiciones de uso",
      "pending": "Faltan datos legales del operador y validación del modelo contractual de TAXIYA. Deben revisarse por separado Taxi y VTC, el transportista contractual, las tarifas, impuestos, cancelaciones, devoluciones, seguros y requisitos de cada territorio."
    },
    "privacy": {
      "intro": "Esta política informa sobre el tratamiento de datos personales en TAXIYA para gestionar cuentas de pasajeros y conductores, verificar vehículos y permisos, solicitar y prestar servicios Taxi/VTC, calcular rutas y tarifas, procesar pagos y atender incidencias.",
      "clauses": [
        [
          "Datos tratados",
          "Podemos tratar datos de identificación y contacto, datos de cuenta, documentos de conductor y vehículo, datos de reserva y trayecto, ubicación GPS durante las funciones de disponibilidad o un viaje activo, y referencias de pago. Los datos completos de tarjeta se gestionan mediante el proveedor de pagos y no deben almacenarse en TAXIYA."
        ],
        [
          "Finalidades y bases jurídicas",
          "La gestión de la cuenta y del viaje se basa en la ejecución del contrato o medidas precontractuales. La verificación documental, contabilidad, prevención del fraude y cumplimiento de obligaciones se realizan cuando exista una obligación legal o un interés legítimo aplicable. Los tratamientos opcionales requieren la base jurídica correspondiente y, cuando proceda, consentimiento separado."
        ],
        [
          "Ubicación",
          "La ubicación se utiliza para validar el punto de recogida, mostrar taxis disponibles y facilitar el despacho y seguimiento de un viaje activo. El permiso del dispositivo puede retirarse desde sus ajustes. Las ubicaciones de vehículos se aproximan en el mapa público; las posiciones VTC no se muestran antes de contratar el servicio."
        ],
        [
          "Notificaciones del dispositivo",
          "Si activas las notificaciones en la app, guardamos un identificador de tu dispositivo y lo usamos, a través de Google Firebase, para avisarte del viaje (conductor asignado, conductor llegando, viaje completado) o, si eres conductor, de nuevas solicitudes y cancelaciones. Los avisos no incluyen direcciones, nombres ni importes. Puedes desactivarlos en los ajustes del dispositivo y el identificador se elimina al cerrar sesión."
        ],
        [
          "Valoraciones y eliminación de cuenta",
          "La valoración de 1 a 5 estrellas tras cada viaje es obligatoria y se asocia al conductor. Puedes solicitar la eliminación de tu cuenta desde Mi cuenta; la administración la completa en un máximo de 30 días. Se borran tu perfil, documentos, lugares guardados, posiciones y dispositivos de notificación. Los viajes, pagos y valoraciones se conservan sin tus datos personales porque la ley exige guardar los registros contables. No se puede eliminar la cuenta con un viaje en curso."
        ],
        [
          "Destinatarios y proveedores",
          "Los datos estrictamente necesarios pueden ser tratados por proveedores tecnológicos de alojamiento y base de datos, pagos y verificación de rutas/geocodificación, bajo los contratos y garantías aplicables. La identidad, ubicación de tratamiento y garantías de cada proveedor deben consultarse en la información contractual vigente de TAXIYA."
        ],
        [
          "Conservación y derechos",
          "Los datos se conservarán durante el tiempo necesario para prestar el servicio y cumplir obligaciones legales, fiscales, de transporte y defensa de reclamaciones. Puedes solicitar acceso, rectificación, supresión, limitación, portabilidad u oposición escribiendo a {email}. También puedes reclamar ante la Agencia Española de Protección de Datos."
        ]
      ],
      "outro": "La publicación de esta versión debe coincidir con la revisión jurídica, los plazos de conservación, los acuerdos con encargados y las ubicaciones reales de los datos configuradas por TAXIYA.",
      "title": "Política de privacidad",
      "pending": "TAXIYA todavía no ha publicado una política de privacidad aprobada. Antes del lanzamiento deben completarse los datos del responsable, bases jurídicas, destinatarios, transferencias, plazos de conservación y canal de ejercicio de derechos, y obtenerse revisión jurídica en España."
    }
  },
  "en": {
    "version": "Version",
    "termsOperator": "Platform operator",
    "privacyOperator": "Data controller",
    "taxId": "NIF",
    "contact": "Contact",
    "pendingTitle": "Document pending legal review and approval.",
    "pendingEnd": "The public service must not launch until this notice is complete and approved.",
    "footer": {
      "label": "Legal information and support",
      "privacy": "Privacy",
      "terms": "Terms of use",
      "support": "Contact administration"
    },
    "terms": {
      "title": "Terms of use",
      "pending": "TAXIYA’s operator details and contractual model still require completion and validation. Taxi and VTC, the contractual carrier, fares, taxes, cancellations, refunds, insurance and each territory’s requirements must be reviewed separately.",
      "intro": "These terms govern access to TAXIYA for passengers and drivers. The identity of the carrier providing each ride, the platform’s legal role and the specific service conditions must be shown before each booking is confirmed.",
      "clauses": [
        [
          "Taxi and VTC are different services",
          "Taxi service is subject to the licences, fares, taximeter and other requirements applicable in the municipality and operating territory. VTC service requires valid authorisation and advance contracting; the booking must be confirmed before the service starts. Territorial requirements may vary."
        ],
        [
          "Bookings and price",
          "Passengers must check the pickup and destination points, service type, and the price or calculation method shown before confirming. For VTC, the calculated price is presented for acceptance and is valid for a limited time. Services must not be offered in territories or under conditions for which the driver or vehicle lacks authorisation."
        ],
        [
          "Drivers and vehicles",
          "Drivers must provide accurate information and keep their driving licence, transport licence or authorisation, vehicle documents, insurance and ITV roadworthiness inspection valid, as well as meeting applicable local requirements. Activation depends on document review and TAXIYA’s territorial approval; drivers cannot provide services while verification is pending or suspended."
        ],
        [
          "Payments and commission",
          "Electronic payments are processed through the configured payment provider. The planned platform model applies a 5% commission to the completed ride amount and allocates the remaining 95% to the driver, subject to legally approved tax, invoicing and settlement conditions. Amounts, taxes, receipts and possible charges must be clearly displayed before contracting."
        ],
        [
          "Cancellations",
          "The current implementation provides for a 5 EUR cancellation fee when a passenger cancels after the driver has accepted the service or is on the way. This fee must not be applied until it has been approved, is clearly displayed before booking and is included in the applicable contractual terms."
        ],
        [
          "Incidents and complaints",
          "Passengers and drivers may report incidents and complaints to {email}. Cancellation, refund, insurance, liability, invoicing and consumer support policies must be consulted in the complete contractual version applicable to the service and territory."
        ]
      ],
      "outro": "This version may only be published after Spanish legal counsel has reviewed the contractual model, carrier identity, fares, taxes, cancellations and regional and municipal obligations."
    },
    "privacy": {
      "title": "Privacy policy",
      "pending": "TAXIYA has not yet published an approved privacy policy. Before launch, the controller details, legal bases, recipients, transfers, retention periods and rights request channel must be completed and reviewed by legal counsel in Spain.",
      "intro": "This policy explains how personal data is processed by TAXIYA to manage passenger and driver accounts, verify vehicles and permits, request and provide Taxi/VTC services, calculate routes and fares, process payments and handle incidents.",
      "clauses": [
        [
          "Data processed",
          "We may process identification and contact details, account data, driver and vehicle documents, booking and ride data, GPS location during availability functions or an active ride, and payment references. Full card details are handled by the payment provider and must not be stored by TAXIYA."
        ],
        [
          "Purposes and legal bases",
          "Account and ride management is based on performance of the contract or pre-contractual measures. Document verification, accounting, fraud prevention and compliance are carried out when a legal obligation or applicable legitimate interest exists. Optional processing requires the appropriate legal basis and separate consent where applicable."
        ],
        [
          "Location",
          "Location is used to validate the pickup point, show available taxis and facilitate dispatch and tracking of an active ride. Device permission can be withdrawn in its settings. Vehicle locations on the public map are approximate; VTC positions are not shown before contracting the service."
        ],
        [
          "Device notifications",
          "If you enable notifications in the app, we store an identifier of your device and use it, through Google Firebase, to alert you about your trip (driver assigned, driver arriving, trip completed) or, if you are a driver, about new requests and cancellations. Alerts do not include addresses, names or amounts. You can turn them off in your device settings and the identifier is deleted when you sign out."
        ],
        [
          "Ratings and account deletion",
          "Rating a trip from 1 to 5 stars after each trip is mandatory and is linked to the driver. You can request deletion of your account from My account; the administration completes it within 30 days. Your profile, documents, saved places, positions and notification devices are erased. Trips, payments and ratings are kept without your personal data because the law requires accounting records to be kept. An account cannot be deleted during an active trip."
        ],
        [
          "Recipients and providers",
          "Strictly necessary data may be processed by technology providers for hosting and database services, payments and route verification/geocoding, under applicable contracts and safeguards. Each provider’s identity, processing location and safeguards must be consulted in TAXIYA’s current contractual information."
        ],
        [
          "Retention and rights",
          "Data will be retained for as long as needed to provide the service and comply with legal, tax and transport obligations and defend claims. You can request access, rectification, erasure, restriction, portability or objection by writing to {email}. You can also lodge a complaint with the Spanish Data Protection Agency."
        ]
      ],
      "outro": "Publication of this version must match the legal review, retention periods, processor agreements and actual data locations configured by TAXIYA."
    }
  },
  "fr": {
    "version": "Version",
    "termsOperator": "Exploitant de la plateforme",
    "privacyOperator": "Responsable du traitement",
    "taxId": "NIF",
    "contact": "Contact",
    "pendingTitle": "Document en attente de vérification juridique et d’approbation.",
    "pendingEnd": "Le service public ne doit pas être lancé avant que cet avis soit complet et approuvé.",
    "footer": {
      "label": "Informations juridiques et assistance",
      "privacy": "Confidentialité",
      "terms": "Conditions d’utilisation",
      "support": "Contacter l’administration"
    },
    "terms": {
      "title": "Conditions d’utilisation",
      "pending": "Les informations juridiques de l’exploitant et la validation du modèle contractuel de TAXIYA restent à compléter. Le Taxi et le VTC, le transporteur contractuel, les tarifs, les impôts, les annulations, les remboursements, les assurances et les exigences de chaque territoire doivent être examinés séparément.",
      "intro": "Ces conditions régissent l’accès à TAXIYA pour les passagers et les conducteurs. L’identité du transporteur qui assure chaque trajet, le rôle juridique de la plateforme et les conditions propres au service doivent être affichés avant de confirmer chaque réservation.",
      "clauses": [
        [
          "Taxi et VTC sont des services distincts",
          "Le service Taxi est soumis aux licences, tarifs, taximètre et autres exigences applicables dans la commune et le territoire d’exploitation. Le service VTC exige une autorisation en cours de validité et une contractualisation préalable ; la réservation doit être confirmée avant le début du service. Les conditions territoriales peuvent varier."
        ],
        [
          "Réservations et prix",
          "Le passager doit vérifier les points de prise en charge et de destination, le type de service et le prix ou la méthode de calcul affichés avant confirmation. Pour le VTC, le prix calculé est présenté pour acceptation et sa validité est limitée. Les services ne doivent pas être proposés dans des territoires ou des conditions pour lesquels le conducteur ou le véhicule ne sont pas autorisés."
        ],
        [
          "Conducteurs et véhicules",
          "Le conducteur doit fournir des informations exactes et maintenir en cours de validité son permis de conduire, sa licence ou autorisation de transport, les documents du véhicule, son assurance et le contrôle technique ITV, ainsi que respecter les exigences locales applicables. L’activation dépend de la vérification des documents et de l’approbation territoriale de TAXIYA ; le conducteur ne peut pas fournir de services tant que la vérification est en attente ou suspendue."
        ],
        [
          "Paiements et commission",
          "Les paiements électroniques sont traités par le prestataire de paiement configuré. Le modèle de plateforme prévu applique une commission de 5 % au montant du trajet terminé et attribue les 95 % restants au conducteur, sous réserve des conditions fiscales, de facturation et de règlement légalement approuvées. Les montants, impôts, reçus et frais éventuels doivent être clairement affichés avant la contractualisation."
        ],
        [
          "Annulations",
          "L’implémentation actuelle prévoit des frais d’annulation de 5 EUR lorsque le passager annule après l’acceptation du service par le conducteur ou lorsque celui-ci est en route. Ces frais ne doivent pas être appliqués tant qu’ils n’ont pas été approuvés, clairement affichés avant la réservation et inclus dans les conditions contractuelles applicables."
        ],
        [
          "Incidents et réclamations",
          "Le passager et le conducteur peuvent signaler les incidents et réclamations à {email}. Les politiques d’annulation, de remboursement, d’assurance, de responsabilité, de facturation et d’assistance aux consommateurs doivent être consultées dans la version contractuelle complète applicable au service et au territoire."
        ]
      ],
      "outro": "Cette version ne doit être publiée qu’après vérification par un conseil juridique espagnol du modèle contractuel, de l’identité du transporteur, des tarifs, des impôts, des annulations et des obligations régionales et municipales."
    },
    "privacy": {
      "title": "Politique de confidentialité",
      "pending": "TAXIYA n’a pas encore publié de politique de confidentialité approuvée. Avant le lancement, les coordonnées du responsable, les bases juridiques, les destinataires, les transferts, les délais de conservation et le canal d’exercice des droits doivent être complétés et faire l’objet d’une vérification juridique en Espagne.",
      "intro": "Cette politique informe sur le traitement des données personnelles par TAXIYA pour gérer les comptes des passagers et des conducteurs, vérifier les véhicules et autorisations, demander et fournir des services Taxi/VTC, calculer les itinéraires et tarifs, traiter les paiements et gérer les incidents.",
      "clauses": [
        [
          "Données traitées",
          "Nous pouvons traiter des données d’identification et de contact, les données de compte, les documents du conducteur et du véhicule, les données de réservation et de trajet, la localisation GPS pendant les fonctions de disponibilité ou un trajet actif, et les références de paiement. Les données complètes de carte sont gérées par le prestataire de paiement et ne doivent pas être stockées par TAXIYA."
        ],
        [
          "Finalités et bases juridiques",
          "La gestion du compte et du trajet repose sur l’exécution du contrat ou sur des mesures précontractuelles. La vérification des documents, la comptabilité, la prévention de la fraude et le respect des obligations sont réalisés lorsqu’une obligation légale ou un intérêt légitime applicable existe. Les traitements facultatifs nécessitent la base juridique appropriée et, le cas échéant, un consentement distinct."
        ],
        [
          "Localisation",
          "La localisation sert à valider le point de prise en charge, afficher les taxis disponibles et faciliter l’attribution et le suivi d’un trajet actif. L’autorisation de l’appareil peut être retirée dans ses réglages. Les positions des véhicules sur la carte publique sont approximatives ; les positions VTC ne sont pas affichées avant la contractualisation du service."
        ],
        [
          "Notifications de l'appareil",
          "Si vous activez les notifications dans l'application, nous conservons un identifiant de votre appareil et l'utilisons, via Google Firebase, pour vous alerter sur votre course (chauffeur assigné, chauffeur en approche, course terminée) ou, si vous êtes chauffeur, sur les nouvelles demandes et annulations. Les alertes ne contiennent ni adresses, ni noms, ni montants. Vous pouvez les désactiver dans les réglages de l'appareil et l'identifiant est supprimé à la déconnexion."
        ],
        [
          "Notes et suppression du compte",
          "La note de 1 à 5 étoiles après chaque course est obligatoire et rattachée au chauffeur. Vous pouvez demander la suppression de votre compte depuis Mon compte ; l'administration la traite sous 30 jours maximum. Votre profil, documents, lieux enregistrés, positions et appareils de notification sont effacés. Les courses, paiements et notes sont conservés sans vos données personnelles, car la loi impose de garder les écritures comptables. Un compte ne peut pas être supprimé pendant une course en cours."
        ],
        [
          "Destinataires et prestataires",
          "Les données strictement nécessaires peuvent être traitées par des prestataires technologiques d’hébergement et de base de données, de paiement et de vérification d’itinéraires/géocodage, selon les contrats et garanties applicables. L’identité, le lieu de traitement et les garanties de chaque prestataire doivent être consultés dans les informations contractuelles en vigueur de TAXIYA."
        ],
        [
          "Conservation et droits",
          "Les données seront conservées pendant la durée nécessaire à la fourniture du service et au respect des obligations légales, fiscales et de transport, ainsi qu’à la défense des réclamations. Vous pouvez demander l’accès, la rectification, l’effacement, la limitation, la portabilité ou l’opposition en écrivant à {email}. Vous pouvez également déposer une réclamation auprès de l’Agence espagnole de protection des données."
        ]
      ],
      "outro": "La publication de cette version doit correspondre à la vérification juridique, aux délais de conservation, aux accords avec les sous-traitants et aux lieux réels des données configurés par TAXIYA."
    }
  },
  "ru": {
    "version": "Версия",
    "termsOperator": "Оператор платформы",
    "privacyOperator": "Оператор персональных данных",
    "taxId": "NIF",
    "contact": "Контакты",
    "pendingTitle": "Документ требует проверки юристом и утверждения.",
    "pendingEnd": "Публичный сервис не должен запускаться до завершения и утверждения этого документа.",
    "footer": {
      "label": "Правовая информация и поддержка",
      "privacy": "Конфиденциальность",
      "terms": "Условия использования",
      "support": "Связаться с администрацией"
    },
    "terms": {
      "title": "Условия использования",
      "pending": "Необходимо дополнить юридические данные оператора и подтвердить договорную модель TAXIYA. Требуется отдельная проверка услуг Taxi и VTC, договорного перевозчика, тарифов, налогов, отмен, возвратов, страхования и требований каждой территории.",
      "intro": "Настоящие условия регулируют доступ пассажиров и водителей к TAXIYA. Информация о перевозчике, выполняющем каждую поездку, юридической роли платформы и конкретных условиях услуги должна быть показана до подтверждения каждого заказа.",
      "clauses": [
        [
          "Taxi и VTC — разные услуги",
          "Услуга Taxi подчиняется требованиям к лицензиям, тарифам, таксометрам и другим условиям, действующим в муниципалитете и на территории работы. Для услуги VTC требуется действующее разрешение и предварительное заключение договора; заказ должен быть подтверждён до начала оказания услуги. Территориальные условия могут различаться."
        ],
        [
          "Заказы и стоимость",
          "До подтверждения пассажир должен проверить точки посадки и назначения, тип услуги, а также показанную стоимость или способ её расчёта. Для VTC рассчитанная стоимость предлагается для принятия и действует ограниченное время. Услуги не должны предлагаться на территориях или в условиях, для которых у водителя или автомобиля нет разрешения."
        ],
        [
          "Водители и автомобили",
          "Водитель должен предоставлять точные сведения и поддерживать действительность водительского удостоверения, лицензии или разрешения на перевозку, документов автомобиля, страховки и техосмотра ITV, а также соблюдать применимые местные требования. Активация зависит от проверки документов и территориального одобрения TAXIYA; водитель не может оказывать услуги, пока проверка не завершена или приостановлена."
        ],
        [
          "Оплата и комиссия",
          "Электронные платежи обрабатываются настроенным платёжным провайдером. Предусмотренная модель платформы устанавливает комиссию 5% от стоимости завершённой поездки и выделяет оставшиеся 95% водителю при соблюдении юридически утверждённых условий налогообложения, выставления счетов и расчётов. Суммы, налоги, чеки и возможные сборы должны быть ясно показаны до заключения договора."
        ],
        [
          "Отмена заказа",
          "Текущая реализация предусматривает плату за отмену в размере 5 EUR, если пассажир отменяет заказ после того, как водитель его принял или уже направляется к пассажиру. Плата не должна применяться, пока она не утверждена, ясно не показана до заказа и не включена в применимые договорные условия."
        ],
        [
          "Инциденты и жалобы",
          "Пассажиры и водители могут сообщать об инцидентах и жалобах по адресу {email}. Правила отмены, возвратов, страхования, ответственности, выставления счетов и обслуживания потребителей необходимо проверять в полной версии договора, применимой к услуге и территории."
        ]
      ],
      "outro": "Эту версию можно публиковать только после проверки испанским юристом договорной модели, личности перевозчика, тарифов, налогов, отмен и требований автономных сообществ и муниципалитетов."
    },
    "privacy": {
      "title": "Политика конфиденциальности",
      "pending": "TAXIYA ещё не опубликовала утверждённую политику конфиденциальности. До запуска необходимо дополнить сведения об операторе данных, правовых основаниях, получателях, передачах, сроках хранения и канале реализации прав, а также пройти юридическую проверку в Испании.",
      "intro": "Эта политика объясняет обработку персональных данных TAXIYA для управления аккаунтами пассажиров и водителей, проверки автомобилей и разрешений, заказа и оказания услуг Taxi/VTC, расчёта маршрутов и тарифов, обработки платежей и рассмотрения инцидентов.",
      "clauses": [
        [
          "Обрабатываемые данные",
          "Могут обрабатываться идентификационные и контактные данные, данные аккаунта, документы водителя и автомобиля, данные заказов и поездок, GPS-местоположение при работе функций доступности или во время активной поездки, а также платёжные идентификаторы. Полные данные банковской карты обрабатывает платёжный провайдер; они не должны храниться в TAXIYA."
        ],
        [
          "Цели и правовые основания",
          "Управление аккаунтом и поездкой основано на исполнении договора или преддоговорных мерах. Проверка документов, бухгалтерский учёт, предотвращение мошенничества и соблюдение обязательств выполняются при наличии правовой обязанности или применимого законного интереса. Для необязательной обработки требуется соответствующее правовое основание и, когда применимо, отдельное согласие."
        ],
        [
          "Местоположение",
          "Местоположение используется для проверки точки посадки, показа доступных такси, распределения заказов и отслеживания активной поездки. Разрешение устройства можно отозвать в его настройках. Местоположение автомобилей на публичной карте приблизительное; позиции VTC не показываются до заключения договора на услугу."
        ],
        [
          "Уведомления на устройстве",
          "Если вы включите уведомления в приложении, мы сохраним идентификатор вашего устройства и будем использовать его через Google Firebase, чтобы сообщать о поездке (водитель назначен, водитель подъезжает, поездка завершена), а водителям о новых заказах и отменах. В уведомлениях нет адресов, имён и сумм. Их можно отключить в настройках устройства, а идентификатор удаляется при выходе из аккаунта."
        ],
        [
          "Оценки и удаление аккаунта",
          "Оценка от 1 до 5 звёзд после каждой поездки обязательна и относится к водителю. Удаление аккаунта можно запросить в разделе «Мой аккаунт»; администрация выполняет его не позднее чем за 30 дней. Профиль, документы, сохранённые места, позиции и устройства для уведомлений удаляются. Поездки, платежи и оценки остаются без ваших персональных данных, так как закон требует хранить бухгалтерские записи. Аккаунт нельзя удалить во время активной поездки."
        ],
        [
          "Получатели и поставщики услуг",
          "Строго необходимые данные могут обрабатывать технологические поставщики хостинга и базы данных, платежей и проверки маршрутов/геокодирования согласно применимым договорам и гарантиям. Сведения о каждом поставщике, месте обработки и гарантиях необходимо проверять в действующей договорной информации TAXIYA."
        ],
        [
          "Хранение и права",
          "Данные хранятся в течение срока, необходимого для оказания услуги, соблюдения правовых, налоговых и транспортных обязательств и защиты от претензий. Можно запросить доступ, исправление, удаление, ограничение, переносимость данных или возразить против обработки, написав на {email}. Также можно подать жалобу в Испанское агентство по защите данных."
        ]
      ],
      "outro": "Публикация этой версии должна соответствовать юридической проверке, срокам хранения, договорам с обработчиками и фактическим местам хранения данных, настроенным в TAXIYA."
    }
  }
} as const satisfies Record<"es" | "en" | "ru" | "fr", LegalLocale>;

// German, Italian and Chinese show the English legal text until a reviewed translation exists.
// The Spanish version is the one that applies.
const withFooter = (footer: LegalLocale["footer"]) => ({ ...legalCopyBase.en, footer });
export const legalCopy = {
  ...legalCopyBase,
  de: withFooter({ label: "Rechtliche Informationen und Support", privacy: "Datenschutz", terms: "Nutzungsbedingungen", support: "Verwaltung kontaktieren" }),
  it: withFooter({ label: "Informazioni legali e assistenza", privacy: "Privacy", terms: "Condizioni d'uso", support: "Contatta l'amministrazione" }),
  zh: withFooter({ label: "法律信息与客服", privacy: "隐私政策", terms: "使用条款", support: "联系管理员" }),
} as const satisfies Record<TaxiyaLanguage, LegalLocale>;

export type LegalPublication = {
  entity: string;
  nif: string;
  address: string;
  email: string;
  version: string;
};

// Server callers only. No draft operator details are passed to the browser.
export function getLegalPublication(kind: LegalKind, env: Record<string, string | undefined>): LegalPublication | null {
  const entity = env.TAXIYA_LEGAL_ENTITY_NAME?.trim();
  const nif = env.TAXIYA_LEGAL_NIF?.trim();
  const address = env.TAXIYA_LEGAL_ADDRESS?.trim();
  const email = env.TAXIYA_LEGAL_EMAIL?.trim();
  const version = (kind === "terms" ? env.TAXIYA_TERMS_VERSION : env.TAXIYA_PRIVACY_POLICY_VERSION)?.trim();
  const approved = env.TAXIYA_LEGAL_REVIEW_APPROVED?.trim().toLowerCase() === "true";
  if (!entity || !nif || !address || !email || !version || !approved) return null;
  return { entity, nif, address, email, version };
}

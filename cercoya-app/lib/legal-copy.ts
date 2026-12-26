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

// The Spanish text is the original; the rest are translations of it.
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
      "intro": "Estas condiciones regulan el uso de TAXIYA por pasajeros y taxistas. TAXIYA es una plataforma que pone en contacto a pasajeros con taxis con licencia. El transporte lo presta el taxista, con su propia licencia y su propio vehículo; TAXIYA no presta el servicio de transporte.",
      "clauses": [
        [
          "Servicio de taxi",
          "Los viajes se hacen en taxis con licencia y taxímetro, con las tarifas oficiales y las normas del municipio y del territorio donde operan. TAXIYA no ofrece actualmente viajes VTC."
        ],
        [
          "Pedir ahora y reservar",
          "El pasajero debe comprobar la recogida, el destino, el día y la hora antes de confirmar. Una reserva para otro día queda aceptada cuando un taxista la acepta y la app lo muestra. Si nadie la acepta, TAXIYA busca un taxi libre poco antes de la hora, pero no puede garantizar que haya uno disponible. El taxista que no pueda acudir debe avisar en la app lo antes posible."
        ],
        [
          "Conductores y vehículos",
          "El conductor debe facilitar información exacta y mantener vigentes su permiso de conducir, licencia o autorización de transporte, documentación del vehículo, seguro e ITV, además de los requisitos locales aplicables. La activación depende de la revisión documental y de la aprobación territorial de TAXIYA; el conductor no puede prestar servicios mientras la verificación esté pendiente o suspendida."
        ],
        [
          "Precio, pago y comisión",
          "El precio es el que marca el taxímetro según la tarifa oficial, y se paga al taxista en el coche, en efectivo o con tarjeta. Al terminar, el taxista y el pasajero anotan el importe, y el pasajero añade una foto del taxímetro cuando sea posible, para comprobar que es correcto. El taxista paga a TAXIYA una comisión del 5% del importe del viaje, que se descuenta de su saldo. El pasajero no paga ninguna comisión a TAXIYA."
        ],
        [
          "Cancelaciones",
          "TAXIYA no cobra actualmente ninguna tarifa por cancelar. Pedimos cancelar lo antes posible si ya no se necesita el taxi."
        ],
        [
          "Chat y buen uso",
          "El chat sirve solo para organizar el viaje. No se permiten insultos, amenazas, publicidad ni el uso de datos de la otra persona para otros fines. Las valoraciones deben ser sinceras. TAXIYA puede suspender cuentas que incumplan estas condiciones, faciliten datos falsos o anoten importes que no correspondan."
        ],
        [
          "Incidencias y reclamaciones",
          "El pasajero y el taxista pueden comunicar incidencias, objetos perdidos y reclamaciones a {email}. Esto no limita los derechos que la ley reconoce a los consumidores ni las reclamaciones ante el taxista o la administración competente."
        ]
      ],
      "outro": "La versión en español es la que se aplica. Las demás son traducciones para facilitar la lectura.",
      "title": "Condiciones de uso",
      "pending": "Faltan datos legales del operador y validación del modelo contractual de TAXIYA. Deben revisarse por separado Taxi y VTC, el transportista contractual, las tarifas, impuestos, cancelaciones, devoluciones, seguros y requisitos de cada territorio."
    },
    "privacy": {
      "intro": "Esta política explica qué datos personales trata TAXIYA para gestionar cuentas, comprobar taxistas y vehículos, organizar viajes y reservas, permitir el chat del viaje, comprobar importes y atender incidencias.",
      "clauses": [
        [
          "Datos tratados",
          "Tratamos datos de identificación y contacto, datos de la cuenta, documentos del taxista y del vehículo, datos de viajes y reservas, ubicación GPS cuando se pide un taxi, el taxista está disponible o hay un viaje activo, valoraciones, mensajes del chat e importes de los viajes. Los viajes se pagan en el coche: TAXIYA no recibe los datos de la tarjeta del pasajero."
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
          "Chat y foto del taxímetro",
          "Los mensajes y las ubicaciones enviados en el chat los ven el pasajero y el taxista de ese viaje; TAXIYA solo los consulta si es necesario para resolver una incidencia o por obligación legal. Se borran a los 30 días. No se comparten los números de teléfono. La foto del taxímetro y el importe que anota el pasajero los ve la administración de TAXIYA para comprobar el importe y prevenir el fraude (interés legítimo), y se conservan mientras sean necesarios para esa comprobación y posibles reclamaciones. Fotografía solo el taxímetro, sin personas."
        ],
        [
          "Valoraciones y eliminación de cuenta",
          "La valoración de 1 a 5 estrellas tras cada viaje es obligatoria y se asocia al conductor. Puedes solicitar la eliminación de tu cuenta desde Mi cuenta; la administración la completa en un máximo de 30 días. Se borran tu perfil, documentos, lugares guardados, posiciones y dispositivos de notificación. Los viajes, pagos y valoraciones se conservan sin tus datos personales porque la ley exige guardar los registros contables. No se puede eliminar la cuenta con un viaje en curso."
        ],
        [
          "Destinatarios y proveedores",
          "Los datos estrictamente necesarios se tratan en nombre de TAXIYA por proveedores tecnológicos: Supabase (base de datos y archivos), Vercel (alojamiento de la web y estadísticas de visitas sin cookies) y Google Firebase (notificaciones). Para buscar direcciones y mostrar mapas se usan servicios de OpenStreetMap. Algunos proveedores pueden tratar datos fuera del Espacio Económico Europeo con las garantías que exige la ley. No vendemos datos personales."
        ],
        [
          "Conservación y derechos",
          "Los datos se conservarán durante el tiempo necesario para prestar el servicio y cumplir obligaciones legales, fiscales, de transporte y defensa de reclamaciones. Puedes solicitar acceso, rectificación, supresión, limitación, portabilidad u oposición escribiendo a {email}. También puedes reclamar ante la Agencia Española de Protección de Datos."
        ]
      ],
      "outro": "La versión en español es la que se aplica. Las demás son traducciones para facilitar la lectura.",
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
      "intro": "These terms govern the use of TAXIYA by passengers and taxi drivers. TAXIYA is a platform that connects passengers with licensed taxis. The ride is provided by the taxi driver, under their own licence and in their own vehicle; TAXIYA does not provide the transport service.",
      "clauses": [
        [
          "Taxi service",
          "Rides are made in licensed taxis with a taximeter, under the official fares and rules of the municipality and territory where they operate. TAXIYA does not currently offer VTC (private hire) rides."
        ],
        [
          "Ordering now and booking ahead",
          "Passengers must check the pickup, destination, day and time before confirming. A booking for another day is accepted when a driver accepts it and the app shows this. If nobody accepts, TAXIYA looks for a free taxi shortly before the time, but cannot guarantee that one is available. A driver who cannot attend must say so in the app as soon as possible."
        ],
        [
          "Drivers and vehicles",
          "Drivers must provide accurate information and keep their driving licence, transport licence or authorisation, vehicle documents, insurance and ITV roadworthiness inspection valid, as well as meeting applicable local requirements. Activation depends on document review and TAXIYA’s territorial approval; drivers cannot provide services while verification is pending or suspended."
        ],
        [
          "Price, payment and commission",
          "The price is the one shown on the taximeter under the official fare, and is paid to the driver in the car, by cash or card. At the end, both driver and passenger note the amount, and the passenger adds a photo of the taximeter when possible, to check that it is correct. The driver pays TAXIYA a commission of 5% of the ride amount, deducted from their balance. The passenger pays no commission to TAXIYA."
        ],
        [
          "Cancellations",
          "TAXIYA does not currently charge any cancellation fee. Please cancel as soon as possible if you no longer need the taxi."
        ],
        [
          "Chat and fair use",
          "The chat is only for arranging the ride. Insults, threats, advertising and using the other person's data for other purposes are not allowed. Ratings must be honest. TAXIYA may suspend accounts that break these terms, give false information or note incorrect amounts."
        ],
        [
          "Incidents and complaints",
          "Passengers and drivers can report incidents, lost property and complaints to {email}. This does not limit consumers' legal rights or complaints to the driver or the competent authority."
        ]
      ],
      "outro": "The Spanish version is the one that applies. The others are translations to make reading easier."
    },
    "privacy": {
      "title": "Privacy policy",
      "pending": "TAXIYA has not yet published an approved privacy policy. Before launch, the controller details, legal bases, recipients, transfers, retention periods and rights request channel must be completed and reviewed by legal counsel in Spain.",
      "intro": "This policy explains which personal data TAXIYA processes to manage accounts, check drivers and vehicles, arrange rides and bookings, provide the ride chat, check amounts and handle incidents.",
      "clauses": [
        [
          "Data processed",
          "We process identification and contact details, account data, driver and vehicle documents, ride and booking data, GPS location when a taxi is ordered, a driver is available or a ride is active, ratings, chat messages and ride amounts. Rides are paid in the car: TAXIYA does not receive the passenger's card details."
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
          "Chat and taximeter photo",
          "Messages and locations sent in the chat are seen by the passenger and driver of that ride; TAXIYA consults them only if needed to resolve an incident or by legal obligation. They are deleted after 30 days. Phone numbers are not shared. The taximeter photo and the amount noted by the passenger are seen by TAXIYA's administration to check the amount and prevent fraud (legitimate interest), and are kept while needed for that check and possible claims. Photograph only the taximeter, without people."
        ],
        [
          "Ratings and account deletion",
          "Rating a trip from 1 to 5 stars after each trip is mandatory and is linked to the driver. You can request deletion of your account from My account; the administration completes it within 30 days. Your profile, documents, saved places, positions and notification devices are erased. Trips, payments and ratings are kept without your personal data because the law requires accounting records to be kept. An account cannot be deleted during an active trip."
        ],
        [
          "Recipients and providers",
          "Strictly necessary data is processed on behalf of TAXIYA by technology providers: Supabase (database and files), Vercel (website hosting and cookie-free visit statistics) and Google Firebase (notifications). OpenStreetMap services are used to search addresses and show maps. Some providers may process data outside the European Economic Area with the safeguards required by law. We do not sell personal data."
        ],
        [
          "Retention and rights",
          "Data will be retained for as long as needed to provide the service and comply with legal, tax and transport obligations and defend claims. You can request access, rectification, erasure, restriction, portability or objection by writing to {email}. You can also lodge a complaint with the Spanish Data Protection Agency."
        ]
      ],
      "outro": "The Spanish version is the one that applies. The others are translations to make reading easier."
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
      "intro": "Ces conditions régissent l'utilisation de TAXIYA par les passagers et les chauffeurs de taxi. TAXIYA est une plateforme qui met en relation des passagers et des taxis titulaires d'une licence. Le transport est assuré par le chauffeur, avec sa propre licence et son propre véhicule ; TAXIYA ne fournit pas le service de transport.",
      "clauses": [
        [
          "Service de taxi",
          "Les trajets sont effectués dans des taxis avec licence et compteur, selon les tarifs officiels et les règles de la commune et du territoire concernés. TAXIYA ne propose pas actuellement de trajets VTC."
        ],
        [
          "Commander maintenant et réserver",
          "Le passager doit vérifier le départ, la destination, le jour et l'heure avant de confirmer. Une réservation pour un autre jour est acceptée lorsqu'un chauffeur l'accepte et que l'application l'indique. Si personne ne l'accepte, TAXIYA cherche un taxi libre peu avant l'heure, sans pouvoir garantir sa disponibilité. Le chauffeur empêché doit prévenir dans l'application dès que possible."
        ],
        [
          "Conducteurs et véhicules",
          "Le conducteur doit fournir des informations exactes et maintenir en cours de validité son permis de conduire, sa licence ou autorisation de transport, les documents du véhicule, son assurance et le contrôle technique ITV, ainsi que respecter les exigences locales applicables. L’activation dépend de la vérification des documents et de l’approbation territoriale de TAXIYA ; le conducteur ne peut pas fournir de services tant que la vérification est en attente ou suspendue."
        ],
        [
          "Prix, paiement et commission",
          "Le prix est celui du compteur selon le tarif officiel ; il est payé au chauffeur dans la voiture, en espèces ou par carte. À la fin, le chauffeur et le passager notent le montant, et le passager ajoute si possible une photo du compteur, pour vérifier qu'il est correct. Le chauffeur verse à TAXIYA une commission de 5 % du montant du trajet, déduite de son solde. Le passager ne paie aucune commission à TAXIYA."
        ],
        [
          "Annulations",
          "TAXIYA ne facture actuellement aucuns frais d'annulation. Merci d'annuler dès que possible si le taxi n'est plus nécessaire."
        ],
        [
          "Chat et bon usage",
          "Le chat sert uniquement à organiser le trajet. Les insultes, les menaces, la publicité et l'utilisation des données de l'autre personne à d'autres fins sont interdites. Les notes doivent être sincères. TAXIYA peut suspendre les comptes qui ne respectent pas ces conditions, donnent de fausses informations ou notent des montants inexacts."
        ],
        [
          "Incidents et réclamations",
          "Le passager et le chauffeur peuvent signaler incidents, objets perdus et réclamations à {email}. Cela ne limite pas les droits légaux des consommateurs ni les réclamations auprès du chauffeur ou de l'autorité compétente."
        ]
      ],
      "outro": "La version espagnole est celle qui s'applique. Les autres sont des traductions pour faciliter la lecture."
    },
    "privacy": {
      "title": "Politique de confidentialité",
      "pending": "TAXIYA n’a pas encore publié de politique de confidentialité approuvée. Avant le lancement, les coordonnées du responsable, les bases juridiques, les destinataires, les transferts, les délais de conservation et le canal d’exercice des droits doivent être complétés et faire l’objet d’une vérification juridique en Espagne.",
      "intro": "Cette politique explique quelles données personnelles TAXIYA traite pour gérer les comptes, vérifier les chauffeurs et les véhicules, organiser trajets et réservations, permettre le chat du trajet, vérifier les montants et traiter les incidents.",
      "clauses": [
        [
          "Données traitées",
          "Nous traitons les données d'identification et de contact, les données du compte, les documents du chauffeur et du véhicule, les données de trajets et de réservations, la position GPS lorsqu'un taxi est commandé, que le chauffeur est disponible ou qu'un trajet est en cours, les notes, les messages du chat et les montants des trajets. Les trajets sont payés dans la voiture : TAXIYA ne reçoit pas les données de carte du passager."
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
          "Chat et photo du compteur",
          "Les messages et positions envoyés dans le chat sont vus par le passager et le chauffeur de ce trajet ; TAXIYA ne les consulte que si nécessaire pour résoudre un incident ou par obligation légale. Ils sont supprimés après 30 jours. Les numéros de téléphone ne sont pas partagés. La photo du compteur et le montant noté par le passager sont vus par l'administration de TAXIYA pour vérifier le montant et prévenir la fraude (intérêt légitime), et conservés tant que nécessaire pour cette vérification et d'éventuelles réclamations. Photographiez uniquement le compteur, sans personnes."
        ],
        [
          "Notes et suppression du compte",
          "La note de 1 à 5 étoiles après chaque course est obligatoire et rattachée au chauffeur. Vous pouvez demander la suppression de votre compte depuis Mon compte ; l'administration la traite sous 30 jours maximum. Votre profil, documents, lieux enregistrés, positions et appareils de notification sont effacés. Les courses, paiements et notes sont conservés sans vos données personnelles, car la loi impose de garder les écritures comptables. Un compte ne peut pas être supprimé pendant une course en cours."
        ],
        [
          "Destinataires et prestataires",
          "Les données strictement nécessaires sont traitées pour le compte de TAXIYA par des prestataires techniques : Supabase (base de données et fichiers), Vercel (hébergement du site et statistiques de visites sans cookies) et Google Firebase (notifications). Les services d'OpenStreetMap servent à chercher les adresses et afficher les cartes. Certains prestataires peuvent traiter des données hors de l'Espace économique européen avec les garanties exigées par la loi. Nous ne vendons pas de données personnelles."
        ],
        [
          "Conservation et droits",
          "Les données seront conservées pendant la durée nécessaire à la fourniture du service et au respect des obligations légales, fiscales et de transport, ainsi qu’à la défense des réclamations. Vous pouvez demander l’accès, la rectification, l’effacement, la limitation, la portabilité ou l’opposition en écrivant à {email}. Vous pouvez également déposer une réclamation auprès de l’Agence espagnole de protection des données."
        ]
      ],
      "outro": "La version espagnole est celle qui s'applique. Les autres sont des traductions pour faciliter la lecture."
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
      "intro": "Эти условия регулируют использование TAXIYA пассажирами и таксистами. TAXIYA — платформа, которая соединяет пассажиров с лицензированными такси. Перевозку выполняет таксист по своей лицензии и на своей машине; TAXIYA сама перевозку не оказывает.",
      "clauses": [
        [
          "Услуга такси",
          "Поездки выполняются на лицензированных такси со счётчиком, по официальным тарифам и правилам муниципалитета и территории, где они работают. Поездки VTC TAXIYA сейчас не предлагает."
        ],
        [
          "Заказ сейчас и заранее",
          "Перед подтверждением пассажир должен проверить место посадки, пункт назначения, день и время. Заказ на другой день считается принятым, когда его принял таксист и приложение это показало. Если никто не принял, TAXIYA незадолго до времени ищет свободное такси, но не может гарантировать, что оно найдётся. Таксист, который не сможет приехать, должен как можно раньше сообщить об этом в приложении."
        ],
        [
          "Водители и автомобили",
          "Водитель должен предоставлять точные сведения и поддерживать действительность водительского удостоверения, лицензии или разрешения на перевозку, документов автомобиля, страховки и техосмотра ITV, а также соблюдать применимые местные требования. Активация зависит от проверки документов и территориального одобрения TAXIYA; водитель не может оказывать услуги, пока проверка не завершена или приостановлена."
        ],
        [
          "Цена, оплата и комиссия",
          "Цена — та, что показывает счётчик по официальному тарифу; она платится таксисту в машине, наличными или картой. В конце сумму записывают и таксист, и пассажир, а пассажир по возможности добавляет фото счётчика, чтобы проверить её правильность. Таксист платит TAXIYA комиссию 5% от суммы поездки, она списывается с его баланса. Пассажир комиссию TAXIYA не платит."
        ],
        [
          "Отмена",
          "Сейчас TAXIYA не берёт плату за отмену. Если такси больше не нужно, просим отменить заказ как можно раньше."
        ],
        [
          "Чат и правила поведения",
          "Чат нужен только для организации поездки. Запрещены оскорбления, угрозы, реклама и использование данных другого человека в иных целях. Оценки должны быть честными. TAXIYA может приостановить аккаунт за нарушение условий, ложные данные или неверно указанные суммы."
        ],
        [
          "Проблемы и претензии",
          "О проблемах, забытых вещах и претензиях пассажир и таксист могут писать на {email}. Это не ограничивает права потребителей по закону и право обратиться к таксисту или в компетентный орган."
        ]
      ],
      "outro": "Применяется версия на испанском языке. Остальные — переводы для удобства чтения."
    },
    "privacy": {
      "title": "Политика конфиденциальности",
      "pending": "TAXIYA ещё не опубликовала утверждённую политику конфиденциальности. До запуска необходимо дополнить сведения об операторе данных, правовых основаниях, получателях, передачах, сроках хранения и канале реализации прав, а также пройти юридическую проверку в Испании.",
      "intro": "Эта политика объясняет, какие персональные данные TAXIYA обрабатывает, чтобы вести аккаунты, проверять таксистов и машины, организовывать поездки и заказы заранее, обеспечивать чат поездки, проверять суммы и решать проблемы.",
      "clauses": [
        [
          "Обрабатываемые данные",
          "Мы обрабатываем имя и контакты, данные аккаунта, документы таксиста и машины, данные поездок и заказов, GPS-местоположение при заказе такси, во время работы таксиста на линии и во время поездки, оценки, сообщения чата и суммы поездок. Поездка оплачивается в машине: данные карты пассажира TAXIYA не получает."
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
          "Чат и фото счётчика",
          "Сообщения и точки на карте, отправленные в чат, видят пассажир и таксист этой поездки; TAXIYA смотрит их только при необходимости разобрать проблему или по требованию закона. Они удаляются через 30 дней. Номера телефонов не передаются. Фото счётчика и сумму, указанную пассажиром, видит администрация TAXIYA, чтобы проверить сумму и предотвратить обман (законный интерес); они хранятся, пока нужны для этой проверки и возможных претензий. Фотографируйте только счётчик, без людей."
        ],
        [
          "Оценки и удаление аккаунта",
          "Оценка от 1 до 5 звёзд после каждой поездки обязательна и относится к водителю. Удаление аккаунта можно запросить в разделе «Мой аккаунт»; администрация выполняет его не позднее чем за 30 дней. Профиль, документы, сохранённые места, позиции и устройства для уведомлений удаляются. Поездки, платежи и оценки остаются без ваших персональных данных, так как закон требует хранить бухгалтерские записи. Аккаунт нельзя удалить во время активной поездки."
        ],
        [
          "Получатели и поставщики услуг",
          "Строго необходимые данные обрабатывают по поручению TAXIYA технические поставщики: Supabase (база данных и файлы), Vercel (хостинг сайта и статистика посещений без cookies) и Google Firebase (уведомления). Для поиска адресов и показа карт используются сервисы OpenStreetMap. Некоторые поставщики могут обрабатывать данные за пределами Европейской экономической зоны с гарантиями, которых требует закон. Персональные данные мы не продаём."
        ],
        [
          "Хранение и права",
          "Данные хранятся в течение срока, необходимого для оказания услуги, соблюдения правовых, налоговых и транспортных обязательств и защиты от претензий. Можно запросить доступ, исправление, удаление, ограничение, переносимость данных или возразить против обработки, написав на {email}. Также можно подать жалобу в Испанское агентство по защите данных."
        ]
      ],
      "outro": "Применяется версия на испанском языке. Остальные — переводы для удобства чтения."
    }
  }
} as const satisfies Record<"es" | "en" | "ru" | "fr", LegalLocale>;

// German, Italian, Chinese, Dutch and Norwegian show the English legal text until a reviewed translation exists.
// The Spanish version is the one that applies.
const withFooter = (footer: LegalLocale["footer"]) => ({ ...legalCopyBase.en, footer });
export const legalCopy = {
  ...legalCopyBase,
  de: withFooter({ label: "Rechtliche Informationen und Support", privacy: "Datenschutz", terms: "Nutzungsbedingungen", support: "Verwaltung kontaktieren" }),
  it: withFooter({ label: "Informazioni legali e assistenza", privacy: "Privacy", terms: "Condizioni d'uso", support: "Contatta l'amministrazione" }),
  nl: withFooter({ label: "Juridische informatie en support", privacy: "Privacy", terms: "Gebruiksvoorwaarden", support: "Contact met de administratie" }),
  no: withFooter({ label: "Juridisk informasjon og hjelp", privacy: "Personvern", terms: "Vilkår for bruk", support: "Kontakt administrasjonen" }),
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

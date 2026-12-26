"use client";

import { useState } from "react";
import { quickText, rideText } from "@/lib/ride-text";
import { type TaxiyaLanguage, pick } from "@/lib/use-taxiya-language";

type Words = Record<TaxiyaLanguage, string>;
const TITLE: Words = { es: "Todo claro, de principio a fin", en: "Clear from start to finish", ru: "Всё понятно от начала до конца", fr: "Tout est clair, du début à la fin", de: "Klar von Anfang bis Ende", it: "Tutto chiaro, dall’inizio alla fine", zh: "全程清楚明了", nl: "Duidelijk van begin tot eind", no: "Klart fra start til slutt" };
const PASSENGER: Words = { es: "Soy pasajero", en: "I am a passenger", ru: "Я пассажир", fr: "Je suis passager", de: "Ich bin Fahrgast", it: "Sono passeggero", zh: "我是乘客", nl: "Ik ben passagier", no: "Jeg er passasjer" };
const DRIVER: Words = { es: "Soy taxista", en: "I am a taxi driver", ru: "Я таксист", fr: "Je suis chauffeur", de: "Ich bin Taxifahrer", it: "Sono tassista", zh: "我是司机", nl: "Ik ben taxichauffeur", no: "Jeg er taxisjåfør" };
const EXAMPLE: Words = { es: "Ejemplo", en: "Example", ru: "Пример", fr: "Exemple", de: "Beispiel", it: "Esempio", zh: "示例", nl: "Voorbeeld", no: "Eksempel" };

const CARDS: Record<"passenger" | "driver", { title: Words; text: Words }[]> = {
  passenger: [
    { title: { es: "Reserva para otro día", en: "Book for another day", ru: "Закажи на другой день", fr: "Réservez pour un autre jour", de: "Für einen anderen Tag bestellen", it: "Prenota per un altro giorno", zh: "预约其他日期", nl: "Reserveer voor een andere dag", no: "Bestill til en annen dag" },
      text: { es: "Pulsa «Reservar», elige día y hora. Cuando un taxista acepta, ves su nombre, su coche y la matrícula.", en: "Tap «Book ahead» and choose the day and time. When a driver accepts, you see the name, car and number plate.", ru: "Нажми «Заранее», выбери день и время. Когда таксист примет заказ, увидишь его имя, машину и номер.", fr: "Touchez «Réserver», choisissez le jour et l’heure. Quand un chauffeur accepte, vous voyez son nom, sa voiture et la plaque.", de: "Tippe «Vorbestellen», wähle Tag und Uhrzeit. Nimmt ein Fahrer an, siehst du Name, Auto und Kennzeichen.", it: "Tocca «Prenota», scegli giorno e ora. Quando un tassista accetta, vedi nome, auto e targa.", zh: "点击“预约”，选择日期和时间。司机接单后，您会看到姓名、车型和车牌。", nl: "Tik op «Reserveren» en kies dag en tijd. Als een chauffeur accepteert, zie je de naam, de auto en het kenteken.", no: "Trykk «På forhånd» og velg dag og tid. Når en sjåfør godtar, ser du navn, bil og registreringsnummer." } },
    { title: { es: "Habla con el taxista", en: "Talk to your driver", ru: "Напиши таксисту", fr: "Parlez au chauffeur", de: "Schreib dem Fahrer", it: "Parla con il tassista", zh: "与司机沟通", nl: "Praat met je chauffeur", no: "Snakk med sjåføren" },
      text: { es: "Toca una frase o envía dónde estás en el mapa. No se comparte tu teléfono.", en: "Tap a phrase or send where you are on the map. Your phone number is not shared.", ru: "Нажми готовую фразу или отправь точку на карте. Твой телефон никто не видит.", fr: "Touchez une phrase ou envoyez votre position. Votre numéro n’est pas partagé.", de: "Tippe auf einen Satz oder sende deinen Standort. Deine Nummer bleibt privat.", it: "Tocca una frase o invia dove sei sulla mappa. Il tuo numero non viene condiviso.", zh: "点击短语或发送您的地图位置。不会共享您的电话号码。", nl: "Tik op een zin of stuur waar je bent op de kaart. Je telefoonnummer wordt niet gedeeld.", no: "Trykk på en setning eller send hvor du er på kartet. Telefonnummeret ditt deles ikke." } },
    { title: { es: "Pagas lo que marca el taxímetro", en: "Pay what the taximeter shows", ru: "Платишь ровно по счётчику", fr: "Vous payez le prix du compteur", de: "Du zahlst, was das Taxameter zeigt", it: "Paghi quanto segna il tassametro", zh: "按计价器付款", nl: "Je betaalt wat de taximeter aangeeft", no: "Du betaler det taksameteret viser" },
      text: { es: "Al llegar, haz una foto del taxímetro y escribe el importe. Así el precio queda comprobado.", en: "On arrival, take a photo of the taximeter and type the amount, so the price can be checked.", ru: "В конце сфотографируй счётчик и впиши сумму. Так цену всегда можно проверить.", fr: "À l’arrivée, photographiez le compteur et indiquez le montant : le prix est vérifiable.", de: "Fotografiere bei der Ankunft das Taxameter und gib den Betrag ein. So ist der Preis überprüfbar.", it: "All’arrivo, fotografa il tassametro e scrivi l’importo: così il prezzo è verificabile.", zh: "到达后拍下计价器并输入金额，价格便可核对。", nl: "Maak bij aankomst een foto van de taximeter en vul het bedrag in. Zo is de prijs te controleren.", no: "Ta bilde av taksameteret ved ankomst og skriv inn beløpet, så kan prisen kontrolleres." } },
  ],
  driver: [
    { title: { es: "Acepta viajes de otros días", en: "Take rides for other days", ru: "Бери заказы на другие дни", fr: "Acceptez des courses à l’avance", de: "Nimm Fahrten im Voraus an", it: "Accetta corse per altri giorni", zh: "提前接预约单", nl: "Neem ritten voor andere dagen aan", no: "Ta turer for andre dager" },
      text: { es: "Ves el día, la hora y la ruta. Si la aceptas, es tuya. Puedes salir desde 2 horas antes.", en: "You see the day, time and route. If you accept, it is yours. You can set off from 2 hours before.", ru: "Видишь день, час и маршрут. Взял, значит заказ твой. Выехать можно за 2 часа.", fr: "Vous voyez le jour, l’heure et le trajet. Acceptée, elle est à vous. Départ possible 2 heures avant.", de: "Du siehst Tag, Uhrzeit und Strecke. Angenommen heißt: Sie gehört dir. Losfahren ab 2 Stunden vorher.", it: "Vedi giorno, ora e percorso. Se accetti, è tua. Puoi partire da 2 ore prima.", zh: "您能看到日期、时间和路线。接受后即归您。可提前 2 小时出发。", nl: "Je ziet de dag, de tijd en de route. Als je accepteert, is de rit van jou. Je kunt vanaf 2 uur van tevoren vertrekken.", no: "Du ser dag, tid og rute. Godtar du, er turen din. Du kan kjøre fra 2 timer før." } },
    { title: { es: "Encuentra al cliente sin llamar", en: "Find the passenger without calling", ru: "Найди клиента без звонков", fr: "Trouvez le client sans appeler", de: "Finde den Fahrgast ohne Anruf", it: "Trova il cliente senza telefonare", zh: "无需打电话即可找到乘客", nl: "Vind de passagier zonder te bellen", no: "Finn passasjeren uten å ringe" },
      text: { es: "El cliente te envía dónde está. Las frases rápidas te llegan en tu idioma.", en: "The passenger sends you their location. Quick phrases reach you in your language.", ru: "Клиент пришлёт, где он стоит. Готовые фразы придут на твоём языке.", fr: "Le client vous envoie sa position. Les phrases rapides arrivent dans votre langue.", de: "Der Fahrgast schickt dir seinen Standort. Schnelle Sätze kommen in deiner Sprache an.", it: "Il cliente ti invia dove si trova. Le frasi rapide arrivano nella tua lingua.", zh: "乘客会发送位置。快捷短语会以您的语言显示。", nl: "De passagier stuurt je zijn locatie. Snelle zinnen krijg je in je eigen taal.", no: "Passasjeren sender deg posisjonen sin. Hurtigsvar kommer på ditt språk." } },
    { title: { es: "Escribe el importe del taxímetro", en: "Enter the taximeter amount", ru: "Впиши сумму со счётчика", fr: "Indiquez le montant du compteur", de: "Gib den Taxameterbetrag ein", it: "Scrivi l’importo del tassametro", zh: "输入计价器金额", nl: "Vul het bedrag van de taximeter in", no: "Skriv inn beløpet på taksameteret" },
      text: { es: "Al terminar, pon el importe exacto. El cliente también lo escribe y añade una foto.", en: "At the end, enter the exact amount. The passenger enters it too and adds a photo.", ru: "В конце поставь точную сумму. Клиент тоже её вписывает и добавляет фото.", fr: "À la fin, indiquez le montant exact. Le client l’indique aussi, avec une photo.", de: "Gib am Ende den genauen Betrag ein. Der Fahrgast gibt ihn auch ein, mit Foto.", it: "Alla fine, inserisci l’importo esatto. Anche il cliente lo scrive e aggiunge una foto.", zh: "行程结束时输入准确金额。乘客也会输入并附上照片。", nl: "Vul aan het eind het exacte bedrag in. De passagier doet dat ook en voegt een foto toe.", no: "Skriv inn nøyaktig beløp til slutt. Passasjeren gjør det også og legger ved bilde." } },
  ],
};

function Picture({ index, viewer, language }: { index: number; viewer: "passenger" | "driver"; language: TaxiyaLanguage }) {
  const mine = "ml-auto w-fit max-w-[88%] rounded-2xl bg-[#FFCC00] px-3.5 py-2 text-[15px] font-semibold", theirs = "w-fit max-w-[88%] rounded-2xl bg-white px-3.5 py-2 text-[15px] font-semibold";
  if (index === 0) return <div className="rounded-2xl border-2 border-[#138A36] bg-white p-3.5">
    <p className="text-[20px] font-black text-[#B8000F]">🗓 10:30</p>
    <p className="mt-1 text-[15px] font-semibold">Hotel → Aeropuerto</p>
    {viewer === "passenger"
      ? <p className="mt-2 flex items-center justify-between gap-2 text-[15px] font-extrabold text-[#138A36]"><span>✓ {rideText(language, "taken")}</span><span className="shrink-0 rounded-md border-2 border-[#14151A] px-1.5 py-0.5 text-[13px] font-black text-[#14151A]">0000 BBB</span></p>
      : <p className="mt-2 rounded-xl bg-[#E2001A] py-2 text-center text-[15px] font-extrabold text-white">✓ {rideText(language, "take")}</p>}
  </div>;
  if (index === 1) return <div className="space-y-2">
    <p className={viewer === "passenger" ? mine : theirs}>{quickText(language, "luggage")}</p>
    <p className={viewer === "passenger" ? mine : theirs}>📍 {rideText(language, "place")}</p>
    <p className={viewer === "passenger" ? theirs : mine}>{quickText(language, "five_minutes")}</p>
  </div>;
  return <div className="flex items-center gap-3">
    <div className="flex-1 rounded-2xl border-[5px] border-[#3D3F46] bg-[#14151A] px-3 py-4 text-center"><p className="text-[11px] font-bold tracking-[0.2em] text-white">TAXI</p><p className="font-mono text-[30px] font-black leading-none text-[#FF5A4A]">12,50</p></div>
    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#FFCC00] text-3xl">📷</span>
  </div>;
}

/** Shows with small pictures how booking ahead, the chat and the fare check work. With `only`, just one side. */
export default function RideFeatures({ language, only }: { language: TaxiyaLanguage; only?: "passenger" | "driver" }) {
  const [chosen, setChosen] = useState<"passenger" | "driver">("passenger");
  const viewer = only || chosen;
  return <div>
    {!only && <>
      <h2 className="text-4xl font-black tracking-[-0.03em] text-[#E2001A]">{pick(language, TITLE)}</h2>
      <div className="mt-5 grid max-w-md grid-cols-2 gap-1 rounded-2xl bg-white p-1" role="radiogroup">
        {([["passenger", PASSENGER], ["driver", DRIVER]] as const).map(([value, label]) => <button key={value} type="button" role="radio" aria-checked={viewer === value} onClick={() => setChosen(value)} className={"min-h-[52px] rounded-xl px-2 text-[16px] font-extrabold " + (viewer === value ? "bg-[#E2001A] text-white" : "text-[#5B5F6B]")}>{pick(language, label)}</button>)}
      </div>
    </>}
    <div className={"mt-5 grid gap-3 " + (only ? "" : "md:grid-cols-3")}>
      {CARDS[viewer].map((card, index) => <article key={viewer + index} className="flex flex-col rounded-[28px] bg-white p-5 text-[#14151A] shadow-[0_14px_30px_-18px_rgba(0,0,0,0.45)]">
        <div aria-hidden="true" className="grid min-h-[170px] flex-none content-center rounded-2xl bg-[#F1F2F5] p-4"><p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[#5B5F6B]">{pick(language, EXAMPLE)}</p><Picture index={index} viewer={viewer} language={language} /></div>
        <h3 className="mt-4 text-[22px] font-extrabold leading-tight">{pick(language, card.title)}</h3>
        <p className="mt-2 text-[17px] leading-7 text-[#3D3F46]">{pick(language, card.text)}</p>
      </article>)}
    </div>
  </div>;
}
export const HOW_IT_WORKS: Words = { es: "Cómo funcionan las reservas, el chat y el importe", en: "How bookings, chat and the fare work", ru: "Как работают заказы заранее, чат и сумма", fr: "Réservations, chat et montant : comment ça marche", de: "So funktionieren Vorbestellung, Chat und Betrag", it: "Come funzionano prenotazioni, chat e importo", zh: "预约、聊天和金额如何使用", nl: "Zo werken reserveren, chat en bedrag", no: "Slik fungerer forhåndsbestilling, chat og beløp" };

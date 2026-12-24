import { useCallback } from "react";
import { useTaxiyaLanguage } from "./use-taxiya-language";

// The administration panel is written in Spanish. The owner works in Russian, so the menu and the
// driver approval page are also available in Russian. Any text missing here stays in Spanish.
export const ADMIN_RU: Record<string, string> = {
  "Verificación": "Проверка водителей", "Conductores": "Водители", "Saldos": "Балансы", "Estadísticas": "Статистика", "Soporte": "Поддержка",
  "Asociaciones": "Ассоциации", "Pagos": "Платежи", "Taxímetros": "Таксометры", "Eliminaciones": "Удаление аккаунтов", "Ir a la web": "На сайт", "Actualizar": "Обновить",
  "Verificación de conductores y vehículos": "Проверка водителей и машин",
  "Revisa los documentos privados. Un vehículo solo puede activarse después de aprobar el permiso correspondiente a Taxi o VTC.": "Посмотри документы водителя. Машину можно включить только после одобрения лицензии такси.",
  "Cargando solicitudes…": "Загружаем заявки…", "No hay vehículos pendientes de revisión.": "Нет машин, которые ждут проверки.",
  "Aprobar vehículo": "Одобрить машину", "Aprobar": "Одобрить", "Rechazar": "Отклонить", "Provincia": "Провинция", "Permiso declarado": "Номер лицензии от водителя",
  "Autorización oficial": "Официальная лицензия", "Pendiente": "Ожидает", "Sin caducidad": "Бессрочно", "Sin fecha": "Без даты", "ID del conductor": "Номер водителя",
  "Documentos pendientes de aprobar": "Осталось одобрить документы",
  "He comprobado los requisitos legales y territoriales adicionales aplicables a esta licencia en la provincia indicada.": "Я проверил местные требования к этой лицензии в указанной провинции.",
  "Autorización oficial Taxi/VTC": "Данные лицензии такси",
  "Transcribe los datos del permiso oficial aprobado. Verifica el titular en el documento, no en la declaración del conductor.": "Перепиши данные с одобренной лицензии. Владельца смотри в самом документе, а не со слов водителя.",
  "Documento oficial aprobado": "Одобренный документ лицензии", "Seleccionar documento": "Выбрать документ", "Número oficial": "Номер лицензии", "Organismo emisor": "Кто выдал",
  "Municipio": "Город (муниципалитет)", "Comunidad autónoma": "Автономия (например, Comunitat Valenciana)", "Fecha de expedición": "Дата выдачи", "Vigencia": "Срок действия",
  "Seleccionar": "Выбрать", "Con fecha de caducidad": "До определённой даты", "Fecha de caducidad (vacía solo si indefinida)": "Действует до (пусто, только если бессрочно)",
  "Nombre del titular según documento": "Имя владельца лицензии, как в документе", "Titular verificado": "Чья лицензия", "Seleccionar titular": "Выбрать",
  "El conductor": "Самого водителя", "Otra persona (requiere documentación)": "Другого человека (нужны его документы)",
  "Documentos": "Документы", "No se han enviado documentos.": "Документы ещё не присланы.", "Estado": "Статус", "Abrir documento privado (15 min)": "Открыть документ (ссылка на 15 минут)",
  "pending": "ждёт проверки", "approved": "одобрен", "rejected": "отклонён",
  "Documento de identidad": "Удостоверение личности (DNI/NIE)", "Permiso de conducir": "Водительские права", "Licencia de taxi": "Лицензия такси", "Autorización VTC": "Лицензия VTC",
  "Permiso de circulación": "Техпаспорт машины", "Seguro del vehículo": "Страховка машины", "ITV": "Техосмотр (ITV)", "Certificado DGT del conductor": "Справка DGT о водителе",
  "Identidad del titular de la licencia": "Документ владельца лицензии", "Autorización del titular de la licencia": "Разрешение от владельца лицензии", "Otro documento": "Другой документ",
  "Inicia sesión con la cuenta administradora.": "Войди с почтой администратора.", "No se pudo cargar la cola de revisión.": "Не удалось загрузить заявки.", "Error de revisión.": "Ошибка проверки.",
  "No se pudo guardar la revisión.": "Не удалось сохранить решение.", "Revisión guardada.": "Решение сохранено.",
  "Indica el motivo del rechazo (obligatorio):": "Напиши причину отказа (обязательно):", "Escribe un motivo de rechazo de al menos 5 caracteres.": "Причина отказа — минимум 5 букв.",
  "Administrator access required.": "Этот раздел только для администратора. Войди с почтой администратора.", "Administrator permission required.": "Этот раздел только для администратора. Войди с почтой администратора.",
  "Authentication required.": "Войди в аккаунт.", "Invalid session.": "Сеанс истёк. Войди снова.",
  "Confirm that the applicable province-specific requirements have been checked.": "Поставь галочку, что местные требования проверены.",
  "This document has already been reviewed.": "Этот документ уже проверен. Нажми «Обновить».",
  "The uploaded file is missing from private storage; it cannot be approved.": "Файла нет в хранилище, одобрить нельзя. Попроси водителя прислать документ ещё раз.",
  "Only a pending vehicle may be approved.": "Одобрить можно только машину, которая ждёт проверки.",
};

export function useAdminText() {
  const [language] = useTaxiyaLanguage();
  return useCallback((text: string) => (language === "ru" ? ADMIN_RU[text] || text : text), [language]);
}

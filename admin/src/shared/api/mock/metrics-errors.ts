import { HTTP, mockError } from "./errors";

/** Ошибки метрик в формате бэкенда; коды и `details` — как в `backend/openapi.json`. */

export function metricCodeTakenError() {
  return mockError(
    HTTP.conflict,
    "METRIC_CODE_TAKEN",
    {
      ru: "Метрика с таким кодом уже есть. Выберите другой код.",
      uz: "Bunday kodli metrika allaqachon mavjud. Boshqa kod tanlang.",
      en: "A metric with this code already exists. Choose another code.",
    },
    { field: "code" },
  );
}

export function metricFormulaInvalidError(details: {
  issue: string;
  position: number;
  token: string | null;
}) {
  return mockError(
    HTTP.unprocessable,
    "METRIC_FORMULA_INVALID",
    {
      ru: "Формула с ошибкой. Исправьте выделенное место.",
      uz: "Formulada xato bor. Belgilangan joyni tuzating.",
      en: "The formula has an error. Fix the highlighted spot.",
    },
    details,
  );
}

/** `409 CONFLICT` с причиной: `standard_metric` (нельзя удалить стандартную) или `not_standard` (нельзя сбросить свою). */
export function metricConflictError(reason: "standard_metric" | "not_standard") {
  const standard = reason === "standard_metric";
  return mockError(
    HTTP.conflict,
    "CONFLICT",
    {
      ru: standard
        ? "Стандартную метрику удалить нельзя."
        : "Сбросить можно только стандартную метрику.",
      uz: standard
        ? "Standart metrikani oʻchirib boʻlmaydi."
        : "Faqat standart metrikani tiklash mumkin.",
      en: standard
        ? "A standard metric cannot be deleted."
        : "Only a standard metric can be reset.",
    },
    { reason },
  );
}

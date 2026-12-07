import type { ErrorDetails } from "@pm/api-client";
import { HTTP, mockError } from "./errors";

/** Ошибки разделов настроек в формате бэкенда; коды и `details` — как в `backend/openapi.json`. */

export function categoryHasSkusError(activeSkus: number) {
  return mockError(
    HTTP.conflict,
    "CATEGORY_HAS_SKUS",
    {
      ru: "В категории есть действующие SKU. Сначала переместите или заархивируйте их.",
      uz: "Kategoriyada faol SKUlar bor. Avval ularni koʻchiring yoki arxivlang.",
      en: "The category still has active SKUs. Move or archive them first.",
    },
    { active_skus: activeSkus },
  );
}

export function catalogItemArchivedError() {
  return mockError(HTTP.conflict, "CATALOG_ITEM_ARCHIVED", {
    ru: "Запись в архиве. Сначала восстановите её.",
    uz: "Yozuv arxivda. Avval uni tiklang.",
    en: "The item is archived. Restore it first.",
  });
}

export function catalogItemProtectedError() {
  return mockError(HTTP.conflict, "CATALOG_ITEM_PROTECTED", {
    ru: "Встроенный тип нельзя удалить или изменить. Его можно только скрыть.",
    uz: "Ichki turni oʻchirib yoki oʻzgartirib boʻlmaydi. Uni faqat yashirish mumkin.",
    en: "A built-in type cannot be deleted or changed. You can only hide it.",
  });
}

export function catalogCodeTakenError(field: string, value: string) {
  return mockError(
    HTTP.conflict,
    "CATALOG_CODE_TAKEN",
    {
      ru: "Такой код уже занят.",
      uz: "Bunday kod band.",
      en: "This code is already taken.",
    },
    { field, value },
  );
}

export function regionCodeTakenError() {
  return mockError(
    HTTP.conflict,
    "REGION_CODE_TAKEN",
    {
      ru: "Регион с таким кодом уже есть.",
      uz: "Bunday kodli viloyat allaqachon mavjud.",
      en: "A region with this code already exists.",
    },
    { field: "code" },
  );
}

export function locationNameTakenError(entity: string, field: string) {
  return mockError(
    HTTP.conflict,
    "LOCATION_NAME_TAKEN",
    {
      ru: "Такое название или код уже заняты.",
      uz: "Bunday nom yoki kod band.",
      en: "This name or code is already taken.",
    },
    { entity, field },
  );
}

export function locationInUseError(entity: string, counts: Record<string, number>) {
  return mockError(
    HTTP.conflict,
    "LOCATION_IN_USE",
    {
      ru: "Нельзя архивировать: есть действующие маркеты или наши магазины.",
      uz: "Arxivlab boʻlmaydi: faol doʻkonlar bor.",
      en: "Cannot archive: there are active stores.",
    },
    { entity, ...counts },
  );
}

export function locationArchivedError() {
  return mockError(HTTP.unprocessable, "LOCATION_ARCHIVED", {
    ru: "Родительская запись в архиве. Сначала восстановите её.",
    uz: "Asosiy yozuv arxivda. Avval uni tiklang.",
    en: "The parent record is archived. Restore it first.",
  });
}

export function pairRegionMismatchError(details: ErrorDetails) {
  return mockError(
    HTTP.unprocessable,
    "STORE_PAIR_REGION_MISMATCH",
    {
      ru: "Наш магазин должен быть в том же регионе, что и маркет.",
      uz: "Bizning doʻkon bozor bilan bir viloyatda boʻlishi kerak.",
      en: "Our store must be in the same region as the competitor store.",
    },
    details,
  );
}

export function parameterInvalidError(key: string, reason: string) {
  return mockError(
    HTTP.unprocessable,
    "PARAMETER_VALUE_INVALID",
    {
      ru: "Значение параметра не принято.",
      uz: "Parametr qiymati qabul qilinmadi.",
      en: "The parameter value was rejected.",
    },
    { key, reason },
  );
}

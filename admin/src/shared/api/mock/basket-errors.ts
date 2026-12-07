import type { ErrorDetails } from "@pm/api-client";
import { HTTP, mockError } from "./errors";

/** Ошибки корзин и загрузок xlsx в формате бэкенда; коды и `details` — как в `backend/openapi.json`. */

export function basketCodeTakenError() {
  return mockError(
    HTTP.conflict,
    "BASKET_CODE_TAKEN",
    {
      ru: "Корзина с таким кодом уже есть.",
      uz: "Bunday kodli savat allaqachon mavjud.",
      en: "A basket with this code already exists.",
    },
    { field: "code" },
  );
}

export function basketArchivedError() {
  return mockError(HTTP.conflict, "BASKET_ARCHIVED", {
    ru: "Корзина в архиве. Сначала верните её из архива.",
    uz: "Savat arxivda. Avval uni arxivdan qaytaring.",
    en: "The basket is archived. Restore it first.",
  });
}

export function basketNoActiveVersionError() {
  return mockError(HTTP.conflict, "BASKET_NO_ACTIVE_VERSION", {
    ru: "У корзины нет активной версии: загрузите состав.",
    uz: "Savatning faol versiyasi yoʻq: tarkibni yuklang.",
    en: "The basket has no active version: upload its contents.",
  });
}

export function importOutdatedError(details: ErrorDetails) {
  return mockError(
    HTTP.conflict,
    "IMPORT_OUTDATED",
    {
      ru: "Данные изменились после проверки файла. Загрузите файл снова.",
      uz: "Fayl tekshirilgandan keyin maʼlumotlar oʻzgargan. Faylni qayta yuklang.",
      en: "The data changed after the file was checked. Upload the file again.",
    },
    details,
  );
}

export function importHasErrorsError() {
  return mockError(HTTP.conflict, "IMPORT_HAS_ERRORS", {
    ru: "В файле есть ошибки: исправьте их и загрузите файл снова.",
    uz: "Faylda xatolar bor: ularni tuzatib, faylni qayta yuklang.",
    en: "The file has errors: fix them and upload the file again.",
  });
}

export function importGoneError(code: "IMPORT_EXPIRED" | "IMPORT_DISCARDED") {
  return mockError(
    HTTP.gone,
    code,
    code === "IMPORT_EXPIRED"
      ? {
          ru: "Проверка файла устарела. Загрузите файл снова.",
          uz: "Fayl tekshiruvi eskirgan. Faylni qayta yuklang.",
          en: "The file check has expired. Upload the file again.",
        }
      : {
          ru: "Загрузка отменена. Загрузите файл снова.",
          uz: "Yuklash bekor qilingan. Faylni qayta yuklang.",
          en: "The upload was cancelled. Upload the file again.",
        },
  );
}

export function importFileInvalidError(reason: string) {
  return mockError(
    HTTP.unprocessable,
    "IMPORT_FILE_INVALID",
    {
      ru: "Файл не принят: проверьте формат и колонки.",
      uz: "Fayl qabul qilinmadi: format va ustunlarni tekshiring.",
      en: "The file was not accepted: check the format and columns.",
    },
    { reason },
  );
}

export function payloadTooLargeError() {
  return mockError(
    HTTP.tooLarge,
    "PAYLOAD_TOO_LARGE",
    {
      ru: "Файл больше 10 МБ.",
      uz: "Fayl 10 MB dan katta.",
      en: "The file is larger than 10 MB.",
    },
    { reason: "file_too_large" },
  );
}

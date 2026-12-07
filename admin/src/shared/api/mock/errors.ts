import { ApiError, type ErrorCode, type ErrorDetails } from "@pm/api-client";

export const HTTP = {
  unauthorized: 401,
  forbidden: 403,
  notFound: 404,
  conflict: 409,
  gone: 410,
  tooLarge: 413,
  unprocessable: 422,
  locked: 429,
} as const;

export interface MockMessages {
  ru: string;
  uz: string;
  en: string;
}

/** Ошибка в формате бэкенда `{code, message_ru, message_uz, message_en, details}`. */
export function mockError(
  status: number,
  code: ErrorCode,
  messages: MockMessages,
  details: ErrorDetails = null,
): ApiError {
  return new ApiError({
    status,
    requestId: null,
    body: {
      code,
      message_ru: messages.ru,
      message_uz: messages.uz,
      message_en: messages.en,
      details,
    },
  });
}

export function unauthorizedError(): ApiError {
  return mockError(HTTP.unauthorized, "UNAUTHORIZED", {
    ru: "Требуется вход.",
    uz: "Kirish talab qilinadi.",
    en: "Sign-in required.",
  });
}

export function forbiddenError(required: readonly string[] = ["users.manage"]): ApiError {
  return mockError(
    HTTP.forbidden,
    "FORBIDDEN",
    {
      ru: "Недостаточно прав для этого действия.",
      uz: "Bu amal uchun ruxsat yetarli emas.",
      en: "You do not have permission for this action.",
    },
    { required: [...required] },
  );
}

export function notFoundError(): ApiError {
  return mockError(HTTP.notFound, "NOT_FOUND", {
    ru: "Не найдено.",
    uz: "Topilmadi.",
    en: "Not found.",
  });
}

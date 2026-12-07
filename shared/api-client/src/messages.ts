import { resources, type Locale, type Messages } from "@pm/i18n";
import { ApiError, NetworkError, UnexpectedResponseError } from "./errors";

/** Keys of the `errors` group of the @pm/i18n dictionary (texts for failures without a backend message). */
type FallbackKey = keyof Messages["errors"];

function apiMessage(error: ApiError, locale: Locale): string {
  switch (locale) {
    case "ru":
      return error.messageRu;
    case "uz":
      return error.messageUz;
    case "en":
      return error.messageEn;
  }
}

function fallback(key: FallbackKey, locale: Locale): string {
  return resources[locale].errors[key];
}

/** User-facing message in the requested language for any error thrown by the client. */
export function getErrorMessage(error: unknown, locale: Locale): string {
  if (error instanceof ApiError) return apiMessage(error, locale);
  if (error instanceof NetworkError) return fallback("network", locale);
  if (error instanceof UnexpectedResponseError) return fallback("unexpected", locale);
  return fallback("unknown", locale);
}

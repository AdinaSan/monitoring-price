import type { Locale } from "@pm/i18n";
import type { SystemParameter } from "@/shared/api";

/** Название параметра на языке интерфейса — из API, а не из словаря админки. */
export function parameterLabel(parameter: SystemParameter, locale: Locale): string {
  return parameter.label[locale];
}

const DESCRIPTION_FIELD = {
  ru: "description",
  uz: "description_uz",
  en: "description_en",
} as const;

/** Пояснение параметра на языке интерфейса: `description` (RU), `description_uz`, `description_en` из API. */
export function parameterDescription(parameter: SystemParameter, locale: Locale): string {
  return parameter[DESCRIPTION_FIELD[locale]];
}

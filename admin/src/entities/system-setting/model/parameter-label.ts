import type { Locale } from "@pm/i18n";
import type { SystemParameter } from "@/shared/api";

/** Название параметра на языке интерфейса — из API, а не из словаря админки. */
export function parameterLabel(parameter: SystemParameter, locale: Locale): string {
  return parameter.label[locale];
}

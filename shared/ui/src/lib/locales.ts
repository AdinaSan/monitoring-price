/** Языки интерфейса системы. */
export const APP_LOCALES = ["ru", "uz", "en"] as const;

export type AppLocale = (typeof APP_LOCALES)[number];

/** BCP 47-теги для Intl (даты, числа). Узбекский — латиница. */
export const INTL_LOCALE_TAG: Record<AppLocale, string> = {
  ru: "ru-RU",
  uz: "uz-Latn-UZ",
  en: "en-US",
};

/** Понедельник — первый день недели во всех языках системы. */
export const WEEK_STARTS_ON = 1;

const DEFAULT_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
};

/** Узбекские месяцы: в Chromium (Android) у Intl их нет, вместо «dek» выходит «M12». */
const UZ_MONTHS_SHORT = [
  "yan",
  "fev",
  "mar",
  "apr",
  "may",
  "iyn",
  "iyl",
  "avg",
  "sen",
  "okt",
  "noy",
  "dek",
] as const;

/** Дата по умолчанию: «26 окт. 2026 г.» · «26-okt, 2026» · «Oct 26, 2026». Экран может передать свой формат. */
export function formatDate(
  date: Date,
  locale: AppLocale,
  options: Intl.DateTimeFormatOptions = DEFAULT_DATE_FORMAT,
): string {
  if (locale === "uz" && options === DEFAULT_DATE_FORMAT) {
    const month = UZ_MONTHS_SHORT[date.getMonth()] ?? "";
    return `${String(date.getDate())}-${month}, ${String(date.getFullYear())}`;
  }
  return new Intl.DateTimeFormat(INTL_LOCALE_TAG[locale], options).format(date);
}

import type { DayPickerProps } from "react-day-picker";
import { INTL_LOCALE_TAG, type AppLocale } from "../lib/locales";

/**
 * Названия и подписи календаря. Словари `date-fns` не подключаем: они тяжёлые, а узбекский в них
 * (как и в Intl) — в старом алфавите, у нас принят новый (Ş, Ç).
 */
interface CalendarTexts {
  previous: string;
  next: string;
  today: string;
  selected: string;
}

const TEXTS: Record<AppLocale, CalendarTexts> = {
  ru: {
    previous: "Предыдущий месяц",
    next: "Следующий месяц",
    today: "Сегодня",
    selected: "выбрано",
  },
  uz: { previous: "Oldingi oy", next: "Keyingi oy", today: "Bugun", selected: "tanlangan" },
  en: { previous: "Previous month", next: "Next month", today: "Today", selected: "selected" },
};

const UZ_MONTHS = [
  "Yanvar",
  "Fevral",
  "Mart",
  "Aprel",
  "May",
  "Iyun",
  "Iyul",
  "Avgust",
  "Sentabr",
  "Oktabr",
  "Noyabr",
  "Dekabr",
] as const;

/** С воскресенья, как `Date.getDay()`. */
const UZ_WEEKDAYS = [
  "Yakşanba",
  "Duşanba",
  "Seşanba",
  "Çorşanba",
  "Payşanba",
  "Juma",
  "Şanba",
] as const;

const WEEKDAY_LETTERS = 2;

function intl(date: Date, locale: AppLocale, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(INTL_LOCALE_TAG[locale], options).format(date);
}

function monthName(date: Date, locale: AppLocale): string {
  return locale === "uz"
    ? (UZ_MONTHS[date.getMonth()] ?? "")
    : intl(date, locale, { month: "long" });
}

function weekdayName(date: Date, locale: AppLocale): string {
  return locale === "uz"
    ? (UZ_WEEKDAYS[date.getDay()] ?? "")
    : intl(date, locale, { weekday: "long" });
}

/** «сентябрь 2026» · «Sentabr 2026» · «September 2026». */
export function calendarCaption(date: Date, locale: AppLocale): string {
  return `${monthName(date, locale)} ${String(date.getFullYear())}`;
}

/** «пн» · «Du» · «Mo». */
export function calendarWeekday(date: Date, locale: AppLocale): string {
  const name =
    locale === "ru" ? intl(date, locale, { weekday: "short" }) : weekdayName(date, locale);
  return name.slice(0, WEEKDAY_LETTERS);
}

/** Полная дата для скринридера. */
export function calendarDay(date: Date, locale: AppLocale): string {
  return locale === "uz"
    ? `${weekdayName(date, locale)}, ${String(date.getDate())}-${monthName(date, locale).toLowerCase()}, ${String(date.getFullYear())}`
    : intl(date, locale, { dateStyle: "full" });
}

/** Форматы и aria-подписи DayPicker на языке интерфейса. */
export function calendarLocaleProps(
  locale: AppLocale,
): Required<Pick<DayPickerProps, "formatters" | "labels">> {
  const texts = TEXTS[locale];
  const todayPrefix = (isToday: boolean | undefined) => (isToday ? `${texts.today}, ` : "");
  return {
    formatters: {
      formatCaption: (month) => calendarCaption(month, locale),
      formatWeekdayName: (weekday) => calendarWeekday(weekday, locale),
    },
    labels: {
      labelNav: () => "",
      labelPrevious: () => texts.previous,
      labelNext: () => texts.next,
      labelGrid: (month) => calendarCaption(month, locale),
      labelWeekday: (weekday) => weekdayName(weekday, locale),
      labelGridcell: (date, modifiers) =>
        `${todayPrefix(modifiers?.today)}${calendarDay(date, locale)}`,
      labelDayButton: (date, modifiers) =>
        `${todayPrefix(modifiers.today)}${calendarDay(date, locale)}${modifiers.selected ? `, ${texts.selected}` : ""}`,
    },
  };
}

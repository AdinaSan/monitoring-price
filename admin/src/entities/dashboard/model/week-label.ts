import { formatDateRange, type Locale } from "@pm/i18n";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useLocale } from "@/shared/i18n";
import { addDays, isoWeekday, isoWeekStart, todayInTashkent } from "@/shared/lib/iso-date";
import type { WeekOption } from "./week";

const LAST_DAY = 6;
/** ISO-год недели — год её четверга. */
const THURSDAY = 4;
const YEAR_LENGTH = 4;

const midday = (date: string) => `${date}T12:00:00+05:00`;

/** Дни ISO-недели: «21–27 дек»; неделя другого года — с годом: «22–28 дек 2025». */
export function weekPeriod(
  week: WeekOption,
  locale: Locale,
  today: string = todayInTashkent(),
): string {
  const start = isoWeekStart(week.isoYear, week.number);
  const period = formatDateRange(midday(start), midday(addDays(start, LAST_DAY)), locale);
  const currentYear = addDays(today, THURSDAY - isoWeekday(today)).slice(0, YEAR_LENGTH);
  return String(week.isoYear) === currentYear ? period : `${period} ${String(week.isoYear)}`;
}

/** Подпись недели в выборе: «21–27 дек · неделя 52». */
export function useWeekLabel(): (week: WeekOption) => string {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return useCallback(
    (week) =>
      t("dashboard_screen.week_option", {
        period: weekPeriod(week, locale),
        number: week.number,
      }),
    [t, locale],
  );
}

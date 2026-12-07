import { formatDate, type Locale } from "@pm/i18n";
import { INTL_LOCALE_TAG } from "@pm/ui";
import type { OperatorStatsBucket, StatsGroupBy } from "@/shared/api";

/** Сколько подписей по оси X помещается без наложения: остальные пропускаются. */
const MAX_AXIS_LABELS = 7;

/** Подпись столбца: день — «30 ноя», неделя (= волна) — «W49», месяц — «окт». */
export function bucketLabel(
  bucket: OperatorStatsBucket,
  groupBy: StatsGroupBy,
  locale: Locale,
): string {
  if (groupBy === "week") return `W${String(bucket.iso_week ?? "")}`;
  if (groupBy === "month") {
    return new Intl.DateTimeFormat(INTL_LOCALE_TAG[locale], {
      month: "short",
      timeZone: "UTC",
    }).format(new Date(`${bucket.from}T00:00:00Z`));
  }
  return formatDate(`${bucket.from}T12:00:00+05:00`, locale);
}

/** Показывать ли подпись у столбца номер `index` из `count`: равномерно, не больше `MAX_AXIS_LABELS`. */
export function showAxisLabel(index: number, count: number): boolean {
  return index % Math.ceil(count / MAX_AXIS_LABELS) === 0;
}

/** Значения подписывать над столбцами только когда их немного. */
export const MAX_VALUE_LABELS = 8;

import { formatNumber } from "@pm/i18n";
import { Card, CardHeader } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { OperatorStats } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { bucketLabel, MAX_VALUE_LABELS, showAxisLabel } from "../model/bucket-labels";

const PERCENT = 100;

/** «Проверено SKU»: столбцы по дням, неделям (волнам) или месяцам периода, итог справа в шапке. */
export function CheckedChart({ stats }: { stats: OperatorStats }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { buckets, group_by: groupBy } = stats;
  const peak = Math.max(1, ...buckets.map((bucket) => bucket.rows_checked));
  const labelled = buckets.length <= MAX_VALUE_LABELS;

  return (
    <Card className="gap-3 p-4">
      <CardHeader className="items-baseline justify-between">
        <h3 className="text-body-strong">{t("operator_profile.chart_checked")}</h3>
        <span className="text-label text-text-secondary tnum">
          {t("operator_profile.chart_total", {
            value: formatNumber(stats.totals.rows_checked, locale),
          })}
        </span>
      </CardHeader>
      <ol aria-label={t("operator_profile.chart_checked")} className="flex h-36 items-end gap-1">
        {buckets.map((bucket, index) => {
          const label = bucketLabel(bucket, groupBy, locale);
          return (
            <li
              key={bucket.from}
              aria-label={`${label}: ${formatNumber(bucket.rows_checked, locale)}`}
              className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1"
            >
              {labelled ? (
                <span aria-hidden className="text-center text-caption text-text-secondary tnum">
                  {bucket.rows_checked}
                </span>
              ) : null}
              <div
                className="w-full rounded-t-tag bg-chart-1"
                style={{ height: `${(bucket.rows_checked / peak) * PERCENT}%`, minHeight: 2 }}
              />
              <span
                aria-hidden
                className="h-4 truncate text-center text-caption text-text-secondary"
              >
                {showAxisLabel(index, buckets.length) ? label : ""}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

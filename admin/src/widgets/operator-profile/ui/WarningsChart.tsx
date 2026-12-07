import { formatNumber } from "@pm/i18n";
import { Card, CardHeader } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { OperatorStats } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { bucketLabel, MAX_VALUE_LABELS, showAxisLabel } from "../model/bucket-labels";

const WIDTH = 300;
const HEIGHT = 120;
const PAD_TOP = 14;
const PAD_BOTTOM = 8;
/** Верх шкалы не ниже 5 %: при нулях линия не «прилипает» к потолку. */
const MIN_SCALE = 5;
const DECIMALS = 1;

interface Point {
  x: number;
  y: number;
  value: number;
}

/** «Доля предупреждений, %»: линия по столбцам периода; столбцы без строк (нет данных) пропускаются. */
export function WarningsChart({ stats }: { stats: OperatorStats }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { buckets, group_by: groupBy } = stats;
  const scale = Math.max(MIN_SCALE, ...buckets.map((bucket) => bucket.warning_share_percent ?? 0));
  const step = buckets.length > 1 ? WIDTH / (buckets.length - 1) : 0;
  const points = buckets.flatMap((bucket, index): Point[] =>
    bucket.warning_share_percent === null
      ? []
      : [
          {
            x: buckets.length > 1 ? index * step : WIDTH / 2,
            y:
              HEIGHT -
              PAD_BOTTOM -
              (bucket.warning_share_percent / scale) * (HEIGHT - PAD_TOP - PAD_BOTTOM),
            value: bucket.warning_share_percent,
          },
        ],
  );
  const labelled = buckets.length <= MAX_VALUE_LABELS;

  return (
    <Card className="gap-3 p-4">
      <CardHeader>
        <h3 className="text-body-strong">{t("operator_profile.chart_warnings")}</h3>
      </CardHeader>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={t("operator_profile.chart_warnings")}
        className="h-32 w-full overflow-visible"
      >
        <polyline
          points={points.map((point) => `${point.x},${point.y}`).join(" ")}
          fill="none"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          className="stroke-ink"
        />
        {points.map((point) => (
          <g key={point.x}>
            <circle
              cx={point.x}
              cy={point.y}
              r={3.5}
              strokeWidth={2}
              className="fill-surface-1 stroke-ink"
            />
            {labelled ? (
              <text
                x={point.x}
                y={point.y - 8}
                textAnchor="middle"
                fontSize={10}
                className="fill-text-secondary"
              >
                {formatNumber(point.value, locale, DECIMALS)}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
      <div aria-hidden className="flex justify-between gap-1 text-caption text-text-secondary">
        {buckets.map((bucket, index) => (
          <span key={bucket.from} className="min-w-0 flex-1 truncate text-center">
            {showAxisLabel(index, buckets.length) ? bucketLabel(bucket, groupBy, locale) : ""}
          </span>
        ))}
      </div>
    </Card>
  );
}

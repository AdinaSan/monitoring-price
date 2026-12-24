import { cn } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { formatPi, piMeaning, PI_TONE_CLASS, type IndexLabels } from "@/entities/price-index";
import { useLocale } from "@/shared/i18n";
import type { TrendDatum, TrendSeries } from "../model/trend-series";

interface TrendSingleProps {
  series: readonly TrendSeries[];
  point: TrendDatum;
  labels: IndexLabels;
}

/** PI есть только за один сбор: крупные числа по сетям вместо графика из одной точки. */
export function TrendSingle({ series, point, labels }: TrendSingleProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
        {series.map((line) => {
          const pi = point.values[line.key] ?? null;
          const meaning = pi === null ? null : piMeaning(pi);
          return (
            <div
              key={line.key}
              className="flex min-w-0 flex-col gap-1 rounded-card bg-surface-2 p-3"
            >
              <dt className="text-label break-words text-text-secondary">
                {labels.chain(line.chainId)}
              </dt>
              <dd className="flex flex-wrap items-baseline gap-x-2">
                <span className={cn("text-app-title tnum", meaning && PI_TONE_CLASS[meaning.tone])}>
                  {formatPi(pi, locale)}
                </span>
                {meaning ? (
                  <span className="text-label text-text-secondary">
                    {t(`indexes.meaning_${meaning.tone}`, { percent: meaning.percent })}
                  </span>
                ) : null}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="text-label text-text-secondary">{t("charts.single_point")}</p>
    </div>
  );
}

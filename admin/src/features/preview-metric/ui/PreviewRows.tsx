import { useTranslation } from "react-i18next";
import { formatMetricValue } from "@/entities/metric";
import type { MetricFormat, MetricPreviewItem } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { MetaParts } from "@/shared/ui";
import { previewLabel, type PreviewLookups } from "../model/preview-labels";

/** Сколько строк показываем: предпросмотр — проверка формулы, а не отчёт. */
export const PREVIEW_ROWS_SHOWN = 50;

interface PreviewRowsProps {
  items: readonly MetricPreviewItem[];
  format: MetricFormat;
  decimals: number;
  lookups: PreviewLookups;
}

/** Значения формулы по разрезам: разрез и число строк слева, значение по формату метрики справа. */
export function PreviewRows({ items, format, decimals, lookups }: PreviewRowsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const shown = items.slice(0, PREVIEW_ROWS_SHOWN);
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex max-h-80 flex-col overflow-y-auto rounded-card border border-border">
        {shown.map((item, index) => {
          const label = previewLabel(item, lookups, t);
          return (
            <li
              key={`${String(index)}-${label.title}`}
              className="flex min-h-tap items-center justify-between gap-3 border-b border-border px-3 py-2 last:border-b-0"
            >
              <div className="min-w-0">
                <p className="text-body break-words">{label.title}</p>
                <p className="text-label text-text-secondary">
                  <MetaParts
                    parts={[...label.parts, t("metrics.preview_rows", { count: item.rows })]}
                  />
                </p>
              </div>
              <p className="shrink-0 text-body-strong tabular-nums">
                {formatMetricValue(item.value, format, decimals, locale, t("metrics.unit_sum"))}
              </p>
            </li>
          );
        })}
      </ul>
      {items.length > shown.length ? (
        <p className="text-label text-text-secondary">
          {t("metrics.preview_more", { count: items.length - shown.length })}
        </p>
      ) : null}
    </div>
  );
}

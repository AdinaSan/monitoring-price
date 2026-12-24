import { Button } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { metricMeaning, metricName } from "@/entities/metric";
import type { Metric } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ExpandRow, MetaParts } from "@/shared/ui";

interface MetricRowProps {
  metric: Metric;
  canManage: boolean;
  onEdit: (metric: Metric) => void;
  onReset: (metric: Metric) => void;
  onDelete: (metric: Metric) => void;
}

/**
 * Метрика строкой: название и что она показывает простыми словами. По нажатию — формула, формат, версия и
 * действия: стандартную можно изменить и вернуть, свою — изменить и удалить.
 */
export function MetricRow({ metric, canManage, onEdit, onReset, onDelete }: MetricRowProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [open, setOpen] = useState(false);
  const meaning = metricMeaning(metric, t);
  const summary =
    meaning ?? (metric.is_standard ? t("metrics.customized") : t("metrics.custom_summary"));

  return (
    <ExpandRow
      title={metricName(metric, locale)}
      summary={summary}
      open={open}
      onToggle={() => setOpen(!open)}
    >
      <p className="text-body text-text-secondary">{summary}</p>
      <div className="flex flex-col gap-2">
        <p className="text-body-strong">{t("metrics.formula_title")}</p>
        <code className="rounded-field bg-surface-2 px-3 py-2 font-mono text-label break-all whitespace-pre-wrap text-ink">
          {metric.formula}
        </code>
        <p className="text-label text-text-secondary">
          <MetaParts
            parts={[
              t(`metrics.format_${metric.format}`),
              t("metrics.decimals_short", { count: metric.decimals }),
              t(`metrics.level_${metric.level}`),
              t("metrics.version_badge", { version: metric.version }),
              metric.code,
            ]}
          />
        </p>
      </div>
      {canManage ? (
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => onEdit(metric)}>
            {t("settings_common.edit")}
          </Button>
          {metric.is_standard && metric.is_customized ? (
            <Button variant="link" onClick={() => onReset(metric)}>
              {t("metrics.reset")}
            </Button>
          ) : null}
          {metric.is_standard ? null : (
            <Button variant="link" onClick={() => onDelete(metric)}>
              {t("metrics.delete")}
            </Button>
          )}
        </div>
      ) : null}
    </ExpandRow>
  );
}

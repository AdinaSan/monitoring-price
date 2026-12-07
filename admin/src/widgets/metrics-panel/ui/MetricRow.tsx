import { appIcons, IconButton, ResponsiveMenu, StatusTag, type MenuEntry } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { metricName } from "@/entities/metric";
import type { Metric } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { MetaParts } from "@/shared/ui";

interface MetricRowProps {
  metric: Metric;
  canManage: boolean;
  onEdit: (metric: Metric) => void;
  onReset: (metric: Metric) => void;
  onDelete: (metric: Metric) => void;
}

/**
 * Метрика: название на языке интерфейса, формула моноширинным шрифтом, формат, знаки и уровень, версия и тег «изменена».
 * На телефоне — карточка (формула на всю ширину под названием), на десктопе — та же строка шире.
 * Стандартную метрику можно изменить и вернуть к ТЗ, свою — изменить и удалить.
 */
export function MetricRow({ metric, canManage, onEdit, onReset, onDelete }: MetricRowProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const name = metricName(metric, locale);
  const label = `${t("settings_common.actions")}: ${name}`;
  const items: MenuEntry[] = [
    {
      id: "edit",
      label: t("settings_common.edit"),
      icon: appIcons.edit,
      onSelect: () => onEdit(metric),
    },
    metric.is_standard
      ? {
          id: "reset",
          label: t("metrics.reset"),
          icon: appIcons.undo,
          disabled: !metric.is_customized,
          onSelect: () => onReset(metric),
        }
      : {
          id: "delete",
          label: t("metrics.delete"),
          icon: appIcons.delete,
          destructive: true,
          onSelect: () => onDelete(metric),
        },
  ];
  return (
    <li className="flex flex-col gap-2 rounded-card border border-border bg-surface-1 p-3 md:p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-body-strong break-words">{name}</p>
          <p className="text-label text-text-secondary">
            <MetaParts
              parts={[
                t(`metrics.format_${metric.format}`),
                t("metrics.decimals_short", { count: metric.decimals }),
                t(`metrics.level_${metric.level}`),
              ]}
            />
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <StatusTag status="unchecked" icon={false}>
              {t("metrics.version_badge", { version: metric.version })}
            </StatusTag>
            {metric.is_customized ? (
              <StatusTag status="office-edit" icon={false}>
                {t("metrics.customized")}
              </StatusTag>
            ) : null}
            <code className="text-tag text-text-secondary">{metric.code}</code>
          </div>
        </div>
        {canManage ? (
          <ResponsiveMenu
            title={name}
            aria-label={label}
            items={items}
            align="end"
            trigger={<IconButton icon={appIcons.more} label={label} />}
          />
        ) : null}
      </div>
      <code className="rounded-field bg-surface-2 px-3 py-2 font-mono text-label break-all whitespace-pre-wrap text-ink">
        {metric.formula}
      </code>
    </li>
  );
}

import { formatNumber, formatPercent } from "@pm/i18n";
import {
  Card,
  CardHeader,
  CardTitle,
  GroupList,
  GroupListItem,
  GroupListTitle,
  ProgressBar,
  StatusTag,
} from "@pm/ui";
import { useTranslation } from "react-i18next";
import { TASK_STATUS_ORDER, TASK_TAG } from "@/entities/dashboard";
import { formatMetricValue } from "@/entities/metric";
import { regionName } from "@/entities/region";
import type { DashboardSummary } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

const PERCENT_DIGITS = 1;

/**
 * «Покрытие волны» (Main): доля отмеченных строк, покрытие цен, задания по статусам и ход по регионам
 * (регионов больше одного — блок «Ход по регионам»).
 */
export function CoverageCard({
  summary,
  className,
}: {
  summary: DashboardSummary;
  className?: string;
}) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { rows, tasks, price_coverage: coverage } = summary;
  const percent = summary.progress_percent;

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t("dashboard_screen.coverage_title")}</CardTitle>
      </CardHeader>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-kpi tnum">
            {percent === null
              ? "—"
              : formatPercent(percent, locale, percent % 1 === 0 ? 0 : PERCENT_DIGITS)}
          </span>
          <span className="text-body text-text-secondary">
            {t("dashboard_screen.coverage_summary", { stores: summary.stores, tasks: tasks.total })}
          </span>
        </div>
        <p className="text-label text-text-secondary">{t("dashboard_screen.tasks_hint")}</p>
        <ProgressBar
          value={percent ?? 0}
          aria-label={t("dashboard_screen.coverage_title")}
          label={t("dashboard_screen.coverage_marked", {
            marked: formatNumber(rows.marked, locale),
            total: formatNumber(rows.total, locale),
          })}
        />
        {coverage?.value == null ? null : (
          <p className="text-body text-text-secondary">
            {t("dashboard_screen.price_coverage")}:{" "}
            <span className="text-body-strong text-ink tnum">
              {formatMetricValue(coverage.value, coverage.format, coverage.decimals, locale, "")}
            </span>
          </p>
        )}
        <GroupList aria-label={t("dashboard_screen.coverage_title")}>
          {TASK_STATUS_ORDER.map((status) => (
            <GroupListItem
              key={status}
              title={
                <StatusTag status={TASK_TAG[status]}>{t(`market_status.${status}`)}</StatusTag>
              }
              value={formatNumber(tasks[status], locale)}
            />
          ))}
        </GroupList>
        {summary.regions.length > 1 ? (
          <div>
            <GroupListTitle>{t("dashboard_screen.regions_title")}</GroupListTitle>
            <GroupList variant="outline">
              {summary.regions.map((item) => (
                <GroupListItem
                  key={item.region.id}
                  title={regionName(item.region, locale)}
                  meta={t("dashboard_screen.region_line", {
                    tasks: item.tasks.total,
                    stores: item.stores,
                  })}
                  value={
                    item.progress_percent === null
                      ? "—"
                      : formatPercent(item.progress_percent, locale)
                  }
                />
              ))}
            </GroupList>
          </div>
        ) : null}
      </div>
    </Card>
  );
}

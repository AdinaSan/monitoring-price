import { Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useDashboard } from "@/entities/dashboard";
import { QueryErrorState } from "@/shared/ui";
import { useDashboardScope } from "../model/use-dashboard-scope";
import { AnalyticsToolbar } from "./AnalyticsToolbar";
import { CollectionCard } from "./CollectionCard";
import { CoverageCard } from "./CoverageCard";
import { MatrixCard } from "./MatrixCard";

/** Графики выбранной недели (по умолчанию последней): «Сбор по дням», «Ход сбора» и матрица покрытия. */
export function AnalyticsCharts() {
  const { t } = useTranslation();
  const { query, weeks, selected, select } = useDashboardScope();
  const { data, error, isPending, refetch } = useDashboard(query);

  let body;
  if (isPending) {
    body = (
      <div role="status" aria-label={t("common.loading")} className="grid gap-6 lg:grid-cols-12">
        <Skeleton className="h-80 lg:col-span-8" />
        <Skeleton className="h-80 lg:col-span-4" />
      </div>
    );
  } else if (error) {
    body = <QueryErrorState error={error} onRetry={() => void refetch()} variant="block" />;
  } else if (data.wave === null) {
    body = <p className="text-body text-text-secondary">{t("dashboard_screen.no_week")}</p>;
  } else {
    body = (
      <div className="grid gap-6 lg:grid-cols-12">
        <CollectionCard summary={data} className="lg:col-span-8" />
        <CoverageCard summary={data} className="lg:col-span-4" />
        <MatrixCard query={query} className="lg:col-span-12" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AnalyticsToolbar
        wave={data?.wave ?? null}
        weeks={weeks}
        selected={selected}
        onSelectWeek={select}
      />
      {body}
    </div>
  );
}

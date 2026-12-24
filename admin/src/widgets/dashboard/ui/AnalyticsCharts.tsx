import { Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useDashboard } from "@/entities/dashboard";
import { QueryErrorState } from "@/shared/ui";
import { useDashboardScope } from "../model/use-dashboard-scope";
import { CollectionCard } from "./CollectionCard";
import { CoverageCard } from "./CoverageCard";
import { MatrixCard } from "./MatrixCard";

/** Графики недели из панели периода (по умолчанию последней): «Сбор по дням», «Ход сбора» и матрица покрытия. */
export function AnalyticsCharts() {
  const { t } = useTranslation();
  const query = useDashboardScope();
  const { data, error, isPending, refetch } = useDashboard(query);

  if (isPending) {
    return (
      <div role="status" aria-label={t("common.loading")} className="grid gap-6 lg:grid-cols-12">
        <Skeleton className="h-80 lg:col-span-8" />
        <Skeleton className="h-80 lg:col-span-4" />
      </div>
    );
  }
  if (error) {
    return <QueryErrorState error={error} onRetry={() => void refetch()} variant="block" />;
  }
  if (data.wave === null) {
    return (
      <p className="text-body text-text-secondary">
        {t(
          query.number === undefined
            ? "dashboard_screen.no_week"
            : "dashboard_screen.no_week_chosen",
        )}
      </p>
    );
  }
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <CollectionCard summary={data} className="lg:col-span-8" />
      <CoverageCard summary={data} className="lg:col-span-4" />
      <MatrixCard query={query} className="lg:col-span-12" />
    </div>
  );
}

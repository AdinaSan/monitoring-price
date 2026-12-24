import { Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useDashboardNow } from "@/entities/dashboard";
import { useRegion } from "@/entities/region";
import type { DashboardNowQuery } from "@/shared/api";
import { QueryErrorState } from "@/shared/ui";
import { AttentionCard } from "./AttentionCard";
import { DashboardEmpty } from "./DashboardEmpty";
import { DashboardHeader } from "./DashboardHeader";
import { LiveCard } from "./LiveCard";
import { RunningCollections } from "./RunningCollections";
import { TodayTiles } from "./TodayTiles";

/**
 * Верх «Дашборда»: что нужно сделать сегодня (три плитки), «Сборы сейчас», «Требуют внимания» и
 * «Сейчас в маркетах» — по всем текущим сборам региона шапки, без выбора недели.
 */
export function DashboardBoard() {
  const { t } = useTranslation();
  const { regionId } = useRegion();
  const query: DashboardNowQuery = regionId ? { region_id: regionId } : {};
  const { data, error, isPending, refetch } = useDashboardNow(query);

  let body;
  if (isPending) {
    body = (
      <div role="status" aria-label={t("common.loading")} className="grid gap-6 md:grid-cols-3">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    );
  } else if (error) {
    body = <QueryErrorState error={error} onRetry={() => void refetch()} variant="block" />;
  } else if (data.collections.length === 0) {
    body = <DashboardEmpty />;
  } else {
    body = (
      <>
        <TodayTiles now={data} />
        <RunningCollections now={data} />
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <AttentionCard query={query} now={data} />
          <LiveCard query={query} />
        </div>
      </>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <DashboardHeader />
      {body}
    </div>
  );
}

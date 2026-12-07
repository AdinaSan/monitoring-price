import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOperatorMarkets, useOperatorStats } from "@/entities/operator";
import type { OperatorStatsQuery } from "@/shared/api";
import { todayInTashkent } from "@/shared/lib/iso-date";
import { QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { periodQuery, type CustomRange, type StatsPeriod } from "../model/stats-period";
import { CheckedChart } from "./CheckedChart";
import { PeriodControls } from "./PeriodControls";
import { StatsKpis } from "./StatsKpis";
import { WarningsChart } from "./WarningsChart";
import { WhereCollected } from "./WhereCollected";

/** Результат запроса статистики; пока период не определён (нет волны, «Свой» без дат), запроса нет. */
function StatsBody({ operatorId, query }: { operatorId: string; query: OperatorStatsQuery }) {
  const { t } = useTranslation();
  const { data, error, isPending, refetch } = useOperatorStats(operatorId, query);
  if (isPending) return <RowsSkeleton rows={3} size="card" />;
  if (error) return <QueryErrorState error={error} onRetry={() => void refetch()} />;
  if (data.totals.visits === 0 && data.totals.rows_checked === 0) {
    return <p className="text-body text-text-secondary">{t("operator_profile.stats_empty")}</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      <StatsKpis stats={data} />
      <CheckedChart stats={data} />
      <div className="grid gap-3 md:grid-cols-2">
        <WarningsChart stats={data} />
        <WhereCollected stores={data.stores} />
      </div>
    </div>
  );
}

/** «Статистика» (OperatorProfile): период, четыре показателя с динамикой, столбцы, доля предупреждений, «Где собирал». */
export function ProfileStats({ operatorId }: { operatorId: string }) {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<StatsPeriod>("month");
  const [custom, setCustom] = useState<CustomRange | null>(null);
  const markets = useOperatorMarkets(operatorId);
  const query = periodQuery(period, todayInTashkent(), markets.data?.wave ?? null, custom);

  return (
    <section aria-label={t("operator_profile.stats_title")} className="flex flex-col gap-3">
      <h2 className="text-section-title">{t("operator_profile.stats_title")}</h2>
      <PeriodControls period={period} onPeriod={setPeriod} custom={custom} onCustom={setCustom} />
      {query ? <StatsBody operatorId={operatorId} query={query} /> : null}
    </section>
  );
}

import { appIcons, Card, CardHeader, CardTitle, EmptyState, Skeleton } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ALL_CHAINS,
  AwaitingApproval,
  ChainSelect,
  SourceTag,
  useIndexLabels,
  useIndexTrend,
  type IndexFlags,
} from "@/entities/price-index";
import { HeadingHint, QueryErrorState } from "@/shared/ui";
import { hasTrendValues, singlePoint, trendSeries } from "../model/trend-series";
import { TrendChart } from "./TrendChart";
import { TrendSingle } from "./TrendSingle";

/** Сколько последних волн в тренде. */
const TREND_WAVES = 12;

interface IndexTrendCardProps {
  basketId: string;
  regionId: string | undefined;
  flags: IndexFlags;
  draft: boolean;
  /** Показанный сбор: сюда ведёт ссылка, если тренда ещё нет. */
  waveId?: string;
}

/** «Тренд PI по волнам»: корзина × сети за последние 12 недель, включая волны из Excel. */
export function IndexTrendCard({ basketId, regionId, flags, draft, waveId }: IndexTrendCardProps) {
  const { t } = useTranslation();
  const [chain, setChain] = useState(ALL_CHAINS);
  const trend = useIndexTrend({
    basket_id: basketId,
    region_id: regionId,
    limit: TREND_WAVES,
    ...flags,
    ...(chain === ALL_CHAINS ? {} : { chain_id: chain }),
  });
  const all = useIndexTrend({
    basket_id: basketId,
    region_id: regionId,
    limit: TREND_WAVES,
    ...flags,
  });
  const chainIds = [...new Set((all.data?.items ?? []).map((item) => item.chain_id))].filter(
    (id): id is string => id !== null,
  );
  const labels = useIndexLabels(chainIds);
  const weekLabel = (number: number) => t("indexes.week_short", { number });

  let body;
  if (trend.isPending) body = <Skeleton className="h-60 md:h-72" />;
  else if (trend.error) {
    body = (
      <QueryErrorState error={trend.error} onRetry={() => void trend.refetch()} variant="block" />
    );
  } else if (!hasTrendValues(trend.data)) {
    const awaiting = !draft && trend.data.points.length > 0 && !hasTrendValues(all.data);
    body = awaiting ? (
      <AwaitingApproval title={t("indexes.awaiting_trend")} waveId={waveId} />
    ) : (
      <EmptyState icon={appIcons.searchEmpty} title={t("indexes.trend_empty")} />
    );
  } else {
    const { series, data } = trendSeries(trend.data, weekLabel);
    const single = singlePoint(data);
    const imported = data.filter((point) => point.imported).map((point) => point.number);
    body = (
      <>
        {single ? (
          <TrendSingle series={series} point={single} labels={labels} />
        ) : (
          <TrendChart series={series} data={data} labels={labels} />
        )}
        {imported.length > 0 ? (
          <p className="flex flex-wrap items-center gap-2 text-label text-text-secondary">
            <SourceTag kind="imported" />
            {t("indexes.trend_imported", { weeks: imported.join(", ") })}
          </p>
        ) : null}
      </>
    );
  }

  return (
    <Card aria-labelledby="indexes-trend">
      <CardHeader>
        <div className="mr-auto flex min-w-0">
          <HeadingHint
            title={t("indexes.trend_aria")}
            heading={
              <CardTitle id="indexes-trend">
                {t("indexes.trend_title", { basket: labels.basket(basketId) })}
              </CardTitle>
            }
          >
            <p>{t("indexes.trend_note")}</p>
          </HeadingHint>
        </div>
        {draft ? <SourceTag kind="draft" /> : null}
        {chainIds.length > 0 ? (
          <ChainSelect chainIds={chainIds} value={chain} onChange={setChain} labels={labels} />
        ) : null}
      </CardHeader>
      {body}
    </Card>
  );
}

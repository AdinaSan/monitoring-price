import { appIcons, Card, CardHeader, CardTitle, EmptyState, Skeleton } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ALL_CHAINS,
  ChainSelect,
  SourceTag,
  useIndexLabels,
  useIndexTrend,
  type IndexFlags,
} from "@/entities/price-index";
import { QueryErrorState } from "@/shared/ui";
import { trendSeries } from "../model/trend-series";
import { TrendChart } from "./TrendChart";

/** Сколько последних волн в тренде. */
const TREND_WAVES = 12;

interface IndexTrendCardProps {
  basketId: string;
  regionId: string | undefined;
  flags: IndexFlags;
  draft: boolean;
}

/** «Тренд PI по волнам»: корзина × сети за последние 12 недель, включая волны из Excel. */
export function IndexTrendCard({ basketId, regionId, flags, draft }: IndexTrendCardProps) {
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
  } else if (trend.data.points.length === 0) {
    body = <EmptyState icon={appIcons.searchEmpty} title={t("indexes.trend_empty")} />;
  } else {
    const { series, data } = trendSeries(trend.data, weekLabel);
    const imported = data.filter((point) => point.imported).map((point) => point.number);
    body = (
      <>
        <TrendChart series={series} data={data} labels={labels} />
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
        <CardTitle id="indexes-trend">
          {t("indexes.trend_title", { basket: labels.basket(basketId) })}
        </CardTitle>
        {draft ? <SourceTag kind="draft" /> : null}
        <ChainSelect chainIds={chainIds} value={chain} onChange={setChain} labels={labels} />
      </CardHeader>
      {body}
      <p className="text-label text-text-secondary">{t("indexes.trend_note")}</p>
    </Card>
  );
}

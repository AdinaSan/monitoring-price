import { appIcons, Button, Card, CardHeader, CardTitle, EmptyState, useIsMobile } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ALL_CHAINS,
  AwaitingApproval,
  ChainSelect,
  SourceTag,
  useIndexContributions,
  useIndexLabels,
  type IndexFlags,
} from "@/entities/price-index";
import { useCanViewPurchase } from "@/entities/session";
import { QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { ContributionsCards } from "./ContributionsCards";
import { InfluenceHint } from "./InfluenceHint";
import { ContributionsTable } from "./ContributionsTable";

/** Сколько SKU показывать: верх списка, на который стоит смотреть в первую очередь. */
const TOP_SKUS = 15;
/** Сколько строк видно сразу; остальные — по «Показать все». */
const VISIBLE_SKUS = 5;

interface ContributionsCardProps {
  waveId: string;
  regionId: string | undefined;
  flags: IndexFlags;
  draft: boolean;
  /** В сборе не утверждён ни один маркет: официального PI, а с ним и списка, ещё нет. */
  awaiting: boolean;
}

/** «Сильнее всего влияют на PI»: SKU по модулю вклада = вес × отклонение цены. */
export function ContributionsCard({
  waveId,
  regionId,
  flags,
  draft,
  awaiting,
}: ContributionsCardProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const withVolume = useCanViewPurchase();
  const [showAll, setShowAll] = useState(false);
  const [chain, setChain] = useState(ALL_CHAINS);
  const query = useIndexContributions({
    wave_id: waveId,
    region_id: regionId,
    limit: TOP_SKUS,
    ...flags,
    ...(chain === ALL_CHAINS ? {} : { chain_id: chain }),
  });
  const all = useIndexContributions({ wave_id: waveId, region_id: regionId, limit: 1, ...flags });
  const chainIds = (all.data?.chains ?? [])
    .map((item) => item.chain_id)
    .filter((id): id is string => id !== null);
  const labels = useIndexLabels(chainIds);
  const View = isMobile ? ContributionsCards : ContributionsTable;

  let body;
  if (query.isPending) body = <RowsSkeleton size={isMobile ? "card" : "row"} />;
  else if (query.error) {
    body = (
      <QueryErrorState error={query.error} onRetry={() => void query.refetch()} variant="block" />
    );
  } else if (query.data.items.length === 0) {
    body = awaiting ? (
      <AwaitingApproval title={t("indexes.awaiting_top")} waveId={waveId} />
    ) : (
      <EmptyState
        icon={appIcons.searchEmpty}
        title={t("indexes.top_empty")}
        description={t("indexes.top_empty_text")}
      />
    );
  } else {
    const { items } = query.data;
    body = (
      <>
        <View
          items={showAll ? items : items.slice(0, VISIBLE_SKUS)}
          labels={labels}
          withVolume={withVolume}
        />
        {items.length > VISIBLE_SKUS ? (
          <Button
            variant="secondary"
            className="self-center max-sm:w-full"
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? t("indexes.top_show_less") : t("indexes.top_show_all", { n: items.length })}
          </Button>
        ) : null}
      </>
    );
  }

  return (
    <Card aria-labelledby="indexes-top">
      <CardHeader>
        <div className="mr-auto flex min-w-0">
          <InfluenceHint
            heading={<CardTitle id="indexes-top">{t("indexes.top_title")}</CardTitle>}
          />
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

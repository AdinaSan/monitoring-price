import { appIcons, Card, CardHeader, CardTitle, EmptyState, useIsMobile } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ALL_CHAINS,
  ChainSelect,
  SourceTag,
  useIndexContributions,
  useIndexLabels,
  type IndexFlags,
} from "@/entities/price-index";
import { useCanViewPurchase } from "@/entities/session";
import { QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { ContributionsCards } from "./ContributionsCards";
import { ContributionsTable } from "./ContributionsTable";

/** Сколько SKU показывать: верх списка, на который стоит смотреть в первую очередь. */
const TOP_SKUS = 15;

interface ContributionsCardProps {
  waveId: string;
  regionId: string | undefined;
  flags: IndexFlags;
  draft: boolean;
}

/** «Сильнее всего влияют на PI»: SKU по модулю вклада = вес × отклонение цены. */
export function ContributionsCard({ waveId, regionId, flags, draft }: ContributionsCardProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const withVolume = useCanViewPurchase();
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
    body = <EmptyState icon={appIcons.searchEmpty} title={t("indexes.top_empty")} />;
  } else {
    body = <View items={query.data.items} labels={labels} withVolume={withVolume} />;
  }

  return (
    <Card aria-labelledby="indexes-top">
      <CardHeader>
        <CardTitle id="indexes-top">{t("indexes.top_title")}</CardTitle>
        {draft ? <SourceTag kind="draft" /> : null}
        <ChainSelect chainIds={chainIds} value={chain} onChange={setChain} labels={labels} />
      </CardHeader>
      {body}
      <p className="text-label text-text-secondary">{t("indexes.top_note")}</p>
    </Card>
  );
}

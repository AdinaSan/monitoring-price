import { appIcons, Card, CardHeader, CardTitle, EmptyState, Switch, useIsMobile } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  SourceTag,
  useIndexLabels,
  useMarketMedian,
  type IndexFlags,
} from "@/entities/price-index";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import {
  HeadingHint,
  ListPagination,
  QueryErrorState,
  RowsSkeleton,
  SearchField,
} from "@/shared/ui";
import { MedianCards, MedianTable } from "./MedianViews";
import { PiToMedianSummary } from "./PiToMedianSummary";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

interface MarketMedianCardProps {
  waveId: string;
  regionId: string | undefined;
  flags: IndexFlags;
  draft: boolean;
}

/**
 * Медиана рынка по SKU (AD-11.02): медиана от 3 конкурентов, мин. и макс. цена конкурентов, отклонение нашей цены
 * и PI к медиане. Рекомендованной цены нет (Q-09).
 */
export function MarketMedianCard({ waveId, regionId, flags, draft }: MarketMedianCardProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [search, setSearch] = useState("");
  const [onlyMedian, setOnlyMedian] = useState(false);
  const [page, setPage] = useState(1);
  const debounced = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);
  const query = useMarketMedian({
    wave_id: waveId,
    region_id: regionId,
    page,
    page_size: PAGE_SIZE,
    only_with_median: onlyMedian ? "true" : "false",
    ...flags,
    ...(debounced ? { search: debounced } : {}),
  });
  const labels = useIndexLabels([]);
  const View = isMobile ? MedianCards : MedianTable;

  let body;
  if (query.isPending) body = <RowsSkeleton size={isMobile ? "card" : "row"} />;
  else if (query.error) {
    body = (
      <QueryErrorState error={query.error} onRetry={() => void query.refetch()} variant="block" />
    );
  } else if (query.data.items.length === 0) {
    body = <EmptyState icon={appIcons.searchEmpty} title={t("indexes.median_empty")} />;
  } else {
    body = (
      <>
        <View items={query.data.items} labels={labels} />
        <ListPagination meta={query.data.meta} onPage={setPage} />
      </>
    );
  }

  return (
    <Card aria-labelledby="indexes-median">
      <CardHeader>
        <HeadingHint
          title={t("hints.median_title")}
          heading={<CardTitle id="indexes-median">{t("indexes.median_title")}</CardTitle>}
        >
          <p>{t("hints.median_text")}</p>
          <p>{t("indexes.median_note")}</p>
        </HeadingHint>
        {draft ? <SourceTag kind="draft" /> : null}
      </CardHeader>
      {query.data ? <PiToMedianSummary items={query.data.pi_to_median} labels={labels} /> : null}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="md:w-80">
          <SearchField
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            label={t("indexes.median_search")}
            placeholder={t("indexes.median_search")}
          />
        </div>
        <label className="flex min-h-tap items-center gap-2 text-body">
          <Switch
            checked={onlyMedian}
            onCheckedChange={(value) => {
              setOnlyMedian(value);
              setPage(1);
            }}
          />
          {t("indexes.median_only")}
        </label>
      </div>
      {body}
    </Card>
  );
}

import { appIcons, Card, CardHeader, CardTitle, EmptyState, useIsMobile } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { SourceTag, useIndexLabels } from "@/entities/price-index";
import type { BasketIndexes } from "@/shared/api";
import { QueryErrorState, RowsSkeleton, TermHint, TurnoverHint } from "@/shared/ui";
import { indexMatrix } from "../model/index-matrix";
import { BasketIndexesCards } from "./BasketIndexesCards";
import { BasketIndexesTable } from "./BasketIndexesTable";

interface BasketIndexesCardProps {
  data: BasketIndexes | undefined;
  isPending: boolean;
  error: unknown;
  onRetry: () => void;
  draft: boolean;
}

/** «PI по конкурентам и корзинам · волна N» (макет Indexes): таблица на десктопе, карточки на телефоне. */
export function BasketIndexesCard({
  data,
  isPending,
  error,
  onRetry,
  draft,
}: BasketIndexesCardProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const labels = useIndexLabels(
    data ? [...data.items, ...data.awaiting_approval].map((item) => item.chain_id) : [],
  );
  const View = isMobile ? BasketIndexesCards : BasketIndexesTable;

  let body;
  if (isPending) body = <RowsSkeleton size={isMobile ? "card" : "row"} />;
  else if (error) body = <QueryErrorState error={error} onRetry={onRetry} variant="block" />;
  else if (!data || data.waves.length === 0) {
    body = (
      <EmptyState
        icon={appIcons.searchEmpty}
        title={t("indexes.empty_title")}
        description={t("indexes.empty_text")}
      />
    );
  } else {
    const { columns, rows } = indexMatrix(data, labels.chain);
    body = <View columns={columns} rows={rows} labels={labels} />;
  }

  return (
    <Card aria-labelledby="indexes-by-chain">
      <CardHeader>
        <div className="flex min-w-0 items-center gap-1">
          <CardTitle id="indexes-by-chain">
            {data?.number
              ? t("indexes.by_chain_title", { number: data.number })
              : t("indexes.by_chain_title_empty")}
          </CardTitle>
          <TermHint term="pi" />
        </div>
        {draft ? <SourceTag kind="draft" /> : null}
      </CardHeader>
      {body}
      <p className="text-label text-text-secondary">{t("indexes.by_chain_legend")}</p>
      <TurnoverHint />
    </Card>
  );
}

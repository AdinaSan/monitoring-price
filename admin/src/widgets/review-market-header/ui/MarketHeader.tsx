import { marketStatusLabelKey } from "@pm/i18n";
import { ProgressBar, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { BasketLink, OperatorLink } from "@/entities/link";
import { MARKET_TAG } from "@/entities/review";
import type { ReviewStore } from "@/shared/api";
import { MetaParts } from "@/shared/ui";
import { MarketActions, type MarketRowsSummary } from "./MarketActions";

export interface MarketHeaderProps {
  store: ReviewStore;
  /** Сбор маркета: «KVI · 28–30 дек». */
  collection: string;
  basketId: string | null;
  /** Сколько строк можно принять одной кнопкой и сколько замечаний осталось; null — строки грузятся. */
  summary: MarketRowsSummary | null;
  accepting: boolean;
  onAcceptClean: () => void;
}

/**
 * Шапка маркета (макет «Проверка»): кто собрал, сколько строк проверено и одно главное действие —
 * принять строки без замечаний, передать на утверждение или утвердить.
 */
export function MarketHeader({
  store,
  collection,
  basketId,
  summary,
  accepting,
  onAcceptClean,
}: MarketHeaderProps) {
  const { t } = useTranslation();
  return (
    <section
      aria-label={`${store.store.chain_name} · ${store.store.name}`}
      className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-4 md:p-6"
    >
      <div className="flex flex-wrap items-start gap-2">
        <h2 className="min-w-0 flex-1 text-section-title break-words">
          {store.store.chain_name} · {store.store.name}
        </h2>
        <StatusTag status={MARKET_TAG[store.status]}>
          {t(marketStatusLabelKey(store.status))}
        </StatusTag>
      </div>
      <p className="text-body text-text-secondary">
        <MetaParts
          parts={[
            basketId === null ? (
              collection
            ) : (
              <BasketLink basketId={basketId}>{collection}</BasketLink>
            ),
            store.operator ? (
              <OperatorLink operator={store.operator} />
            ) : (
              t("review_screen.free_market")
            ),
          ]}
        />
      </p>
      <ProgressBar
        value={store.rows.office_checked}
        max={store.rows.total}
        label={t("review_screen.rows_checked", {
          done: store.rows.office_checked,
          total: store.rows.total,
        })}
      />
      <MarketActions
        store={store}
        summary={summary}
        accepting={accepting}
        onAcceptClean={onAcceptClean}
      />
    </section>
  );
}

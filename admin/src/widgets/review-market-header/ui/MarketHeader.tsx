import { marketStatusLabelKey } from "@pm/i18n";
import { ProgressBar, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { BasketLink, OperatorLink } from "@/entities/link";
import { MARKET_TAG } from "@/entities/review";
import type { ReviewStore } from "@/shared/api";
import { MetaParts } from "@/shared/ui";

export interface MarketHeaderProps {
  store: ReviewStore;
  /** Сбор маркета: «KVI · 28–30 дек». */
  collection: string;
  basketId: string | null;
}

/** Шапка маркета: какой маркет, чей сбор, кто собрал и сколько строк проверено. Действия — в шагах. */
export function MarketHeader({ store, collection, basketId }: MarketHeaderProps) {
  const { t } = useTranslation();
  const waitsApproval = store.sent_to_approval_at !== null && store.status !== "approved";
  const name = `${store.store.chain_name} · ${store.store.name}`;
  const progress = t("review_screen.rows_checked", {
    done: store.rows.office_checked,
    total: store.rows.total,
  });
  return (
    <section
      aria-label={name}
      className="flex flex-col gap-2 rounded-card border border-border bg-surface-1 p-4"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="min-w-0 text-section-title break-words">{name}</h2>
        <StatusTag status={MARKET_TAG[store.status]}>
          {waitsApproval ? t("review_steps.status_sent") : t(marketStatusLabelKey(store.status))}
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
        label={progress}
        aria-label={progress}
      />
    </section>
  );
}

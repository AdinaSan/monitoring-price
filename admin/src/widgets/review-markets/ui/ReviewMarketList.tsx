import { marketStatusLabelKey } from "@pm/i18n";
import { cn, CountBadge, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { MARKET_GROUPS, MARKET_TAG, marketGroup } from "@/entities/review";
import type { ReviewStore } from "@/shared/api";
import { MetaParts } from "@/shared/ui";

export interface ReviewMarketListProps {
  stores: readonly ReviewStore[];
  selectedId: string | null;
  onSelect: (taskId: string) => void;
  className?: string;
}

function MarketCard({
  store,
  selected,
  onSelect,
}: {
  store: ReviewStore;
  selected: boolean;
  onSelect: () => void;
}) {
  const { t } = useTranslation();
  const toReview = marketGroup(store) === "to_review";
  return (
    <button
      type="button"
      aria-current={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full flex-col items-start gap-1 rounded-card border bg-surface-1 p-3 text-left",
        "hover:bg-surface-2 focus-visible:focus-ring",
        selected ? "border-border-strong" : "border-border",
      )}
    >
      <span className="text-body-strong break-words">
        {store.store.chain_name} · {store.store.name}
      </span>
      <span className="text-label text-text-secondary">
        <MetaParts
          parts={[
            store.operator?.full_name ?? t("review_screen.free_market"),
            t("review_screen.rows_checked", {
              done: store.rows.office_checked,
              total: store.rows.total,
            }),
          ]}
        />
      </span>
      <span className="flex flex-wrap gap-1">
        {toReview && store.rows.attention > 0 ? (
          <StatusTag status="warning">
            {t("review_screen.tag_remarks", { count: store.rows.attention })}
          </StatusTag>
        ) : null}
        {toReview ? null : (
          <StatusTag status={MARKET_TAG[store.status]}>
            {t(marketStatusLabelKey(store.status))}
          </StatusTag>
        )}
      </span>
    </button>
  );
}

/**
 * Маркеты сбора по тому, чей сейчас ход (макет «Проверка», левая колонка): ждут проверки, ждут
 * утверждения, у операторов, готово. Пустые группы не показываются.
 */
export function ReviewMarketList({
  stores,
  selectedId,
  onSelect,
  className,
}: ReviewMarketListProps) {
  const { t } = useTranslation();
  return (
    <nav className={cn("flex flex-col gap-4", className)} aria-label={t("review_screen.markets")}>
      {MARKET_GROUPS.map((group) => {
        const items = stores.filter((store) => marketGroup(store) === group);
        if (items.length === 0) return null;
        return (
          <section key={group} className="flex flex-col gap-2">
            <h2 className="flex items-center gap-2 text-body-strong">
              {t(`review_screen.group_${group}`)}
              <CountBadge>{items.length}</CountBadge>
            </h2>
            <ul className="flex flex-col gap-2">
              {items.map((store) => (
                <li key={store.task_id}>
                  <MarketCard
                    store={store}
                    selected={store.task_id === selectedId}
                    onSelect={() => onSelect(store.task_id)}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </nav>
  );
}

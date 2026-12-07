import { marketStatusLabelKey } from "@pm/i18n";
import { cn, CountBadge, StatusTag } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MARKET_TAG } from "@/entities/review";
import type { ReviewMarketStatus, ReviewStore } from "@/shared/api";
import { MetaParts } from "@/shared/ui";

/** Статусы в боковом фильтре — в порядке работы офиса. */
const SIDE_STATUSES: readonly ReviewMarketStatus[] = [
  "collected",
  "rework",
  "approved",
  "in_progress",
];

export interface ReviewMarketListProps {
  stores: readonly ReviewStore[];
  selectedId: string | null;
  onSelect: (taskId: string) => void;
}

/** Маркеты волны по статусам (макет Review, левая колонка): фильтр со счётчиками и карточки маркетов. */
export function ReviewMarketList({ stores, selectedId, onSelect }: ReviewMarketListProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<ReviewMarketStatus | null>(null);
  const visible = status === null ? stores : stores.filter((store) => store.status === status);
  const filters: { value: ReviewMarketStatus | null; label: string; count: number }[] = [
    { value: null, label: t("review_screen.all_markets"), count: stores.length },
    ...SIDE_STATUSES.map((value) => ({
      value,
      label: t(marketStatusLabelKey(value)),
      count: stores.filter((store) => store.status === value).length,
    })),
  ];

  return (
    <aside className="flex flex-col gap-3" aria-label={t("review_screen.markets")}>
      <nav className="flex flex-wrap gap-1 lg:flex-col">
        {filters.map((filter) => (
          <button
            key={filter.value ?? "all"}
            type="button"
            aria-pressed={status === filter.value}
            onClick={() => setStatus(filter.value)}
            className={cn(
              "flex min-h-11 items-center justify-between gap-2 rounded-field px-3 text-body",
              status === filter.value ? "bg-surface-2 text-body-strong" : "text-text-secondary",
            )}
          >
            {filter.label}
            <CountBadge>{filter.count}</CountBadge>
          </button>
        ))}
      </nav>
      <ul className="flex flex-col gap-2">
        {visible.map((store) => {
          const checked = store.rows.office_checked;
          return (
            <li key={store.task_id}>
              <button
                type="button"
                aria-current={store.task_id === selectedId}
                onClick={() => onSelect(store.task_id)}
                className={cn(
                  "flex w-full flex-col items-start gap-1 rounded-card border p-3 text-left",
                  store.task_id === selectedId ? "border-border-strong" : "border-border",
                )}
              >
                <span className="text-body-strong break-words">
                  {store.store.chain_name} · {store.store.name}
                </span>
                <span className="text-label text-text-secondary">
                  <MetaParts
                    parts={[
                      store.operator?.full_name ?? t("review_screen.free_market"),
                      t("review_screen.rows_checked", { done: checked, total: store.rows.total }),
                    ]}
                  />
                </span>
                <StatusTag status={MARKET_TAG[store.status]}>
                  {t(marketStatusLabelKey(store.status))}
                </StatusTag>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

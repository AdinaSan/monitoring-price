import { Button, Segment, Skeleton, toast, useIsMobile } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { isAcceptable, useAcceptRow, useAcceptRows } from "@/entities/review";
import { reviewErrorText } from "@/features/review-actions";
import { REVIEW_ROW_FILTERS, type ReviewRow, type ReviewRowFilter } from "@/shared/api";
import { useLocale } from "@/shared/i18n/use-locale";
import { QueryErrorState } from "@/shared/ui";
import { ReviewRowCards, ReviewRowsTable } from "@/widgets/review-rows";
import { useReviewHotkeys } from "../model/use-review-hotkeys";
import { ReviewRowsEmpty } from "./ReviewRowsEmpty";

export interface ReviewRowsSectionProps {
  rows: readonly ReviewRow[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  /** Маркет можно передать на утверждение — подсказка в пустом состоянии. */
  canSend: boolean;
  filter: ReviewRowFilter;
  onFilterChange: (filter: ReviewRowFilter) => void;
  editable: boolean;
  selectedId: string | null;
  onSelect: (rowId: string) => void;
  onReturn: (row: ReviewRow) => void;
}

/** Фильтр строк, «Принять выбранные», таблица (десктоп) или карточки (телефон), горячие клавиши. */
export function ReviewRowsSection({
  rows: list,
  loading,
  error,
  onRetry,
  canSend,
  filter,
  onFilterChange,
  editable,
  selectedId,
  onSelect,
  onReturn,
}: ReviewRowsSectionProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isMobile = useIsMobile();
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const acceptOne = useAcceptRow();
  const acceptMany = useAcceptRows();
  const fail = (error: unknown) => toast.error(reviewErrorText(error, t, locale));

  const toggle = (rowId: string) =>
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      return next;
    });
  const select = onSelect;
  const acceptSelected = () => {
    const items = list
      .filter((row) => checked.has(row.id) && isAcceptable(row))
      .map((row) => ({ row_id: row.id, version: row.version }));
    acceptMany.mutate(items, {
      onSuccess: ({ results }) => {
        setChecked(new Set());
        const count = (outcome: string) =>
          results.filter((item) => item.outcome === outcome).length;
        toast.success(
          t("review_screen.bulk_done", {
            accepted: count("accepted"),
            conflict: count("conflict"),
            skipped: count("skipped"),
          }),
        );
      },
      onError: fail,
    });
  };

  useReviewHotkeys({
    rows: list,
    selectedId,
    enabled: editable && !isMobile,
    onSelect: select,
    onAccept: (row) => {
      if (isAcceptable(row)) {
        acceptOne.mutate({ rowId: row.id, body: { version: row.version } }, { onError: fail });
      }
    },
    onReturn,
    onToggle: toggle,
  });

  const props = { rows: list, selectedId, checkedIds: checked, onSelect: select, onToggle: toggle };
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <Segment
          aria-label={t("review_screen.col_name")}
          layout={isMobile ? "grid" : "inline"}
          options={REVIEW_ROW_FILTERS.map((value) => ({
            value,
            label: t(`review_screen.filter_${value}`),
          }))}
          value={filter}
          onValueChange={onFilterChange}
        />
        {editable && checked.size > 0 ? (
          <Button variant="secondary" loading={acceptMany.isPending} onClick={acceptSelected}>
            {t("review_screen.accept_selected", { count: checked.size })}
          </Button>
        ) : null}
      </div>
      {loading ? (
        <Skeleton className="h-40 w-full rounded-card" />
      ) : error ? (
        <QueryErrorState error={error} onRetry={onRetry} variant="block" />
      ) : list.length === 0 ? (
        <ReviewRowsEmpty
          filter={filter}
          canSend={canSend}
          onShowAll={() => onFilterChange("all")}
        />
      ) : isMobile ? (
        <ReviewRowCards {...props} />
      ) : (
        <ReviewRowsTable {...props} />
      )}
      {editable && !isMobile ? (
        <p className="text-label text-text-secondary">{t("review_screen.hotkeys")}</p>
      ) : null}
    </section>
  );
}

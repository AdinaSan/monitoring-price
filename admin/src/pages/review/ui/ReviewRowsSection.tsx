import { Skeleton, toast } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { groupRows, isClean, isOpenRemark, useAcceptRows } from "@/entities/review";
import { reviewErrorText } from "@/features/review-actions";
import type { ReviewRow, ReviewStore } from "@/shared/api";
import { useLocale } from "@/shared/i18n/use-locale";
import { QueryErrorState } from "@/shared/ui";
import { MarketHeader } from "@/widgets/review-market-header";
import { type OpenRowPhotos, ReviewSections } from "@/widgets/review-rows";

/** Сколько строк сервер принимает одним запросом (`POST /admin/rows/accept-bulk`). */
const BULK_ACCEPT_MAX_ITEMS = 500;

export interface ReviewRowsSectionProps {
  store: ReviewStore;
  /** Сбор маркета: «KVI · 28–30 дек». */
  collection: string;
  basketId: string | null;
  rows: readonly ReviewRow[] | undefined;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  editable: boolean;
  selectedId: string | null;
  onOpen: (rowId: string) => void;
  onReturn: (row: ReviewRow) => void;
  /** Открыть фото строки в просмотре. */
  onPhotos: OpenRowPhotos;
}

/**
 * Работа с маркетом (макет «Проверка»): шапка с главным действием и строки по секциям.
 * «Принять без замечаний» принимает все отмеченные строки без замечаний одним действием.
 */
export function ReviewRowsSection({
  store,
  collection,
  basketId,
  rows,
  loading,
  error,
  onRetry,
  editable,
  selectedId,
  onOpen,
  onReturn,
  onPhotos,
}: ReviewRowsSectionProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const acceptMany = useAcceptRows();
  // Группы считаются на каждом рендере: строк немного, а статус строки меняется после каждого действия.
  const groups = groupRows(rows ?? []);
  const clean = groups.clean.filter(isClean);
  const summary =
    rows === undefined
      ? null
      : { clean: clean.length, openRemarks: groups.attention.filter(isOpenRemark).length };

  const acceptClean = async () => {
    const items = clean.map((row) => ({ row_id: row.id, version: row.version }));
    const counts = { accepted: 0, conflict: 0, skipped: 0 };
    try {
      for (let start = 0; start < items.length; start += BULK_ACCEPT_MAX_ITEMS) {
        const { results } = await acceptMany.mutateAsync(
          items.slice(start, start + BULK_ACCEPT_MAX_ITEMS),
        );
        for (const item of results) counts[item.outcome] += 1;
      }
      toast.success(
        counts.conflict + counts.skipped === 0
          ? t("review_screen.bulk_accepted", { count: counts.accepted })
          : t("review_screen.bulk_done", counts),
      );
    } catch (failure) {
      toast.error(reviewErrorText(failure, t, locale));
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <MarketHeader
        store={store}
        collection={collection}
        basketId={basketId}
        summary={editable ? summary : null}
        accepting={acceptMany.isPending}
        onAcceptClean={() => void acceptClean()}
      />
      {loading ? (
        <Skeleton className="h-40 w-full rounded-card" />
      ) : error ? (
        <QueryErrorState error={error} onRetry={onRetry} variant="block" />
      ) : (
        <ReviewSections
          groups={groups}
          editable={editable}
          selectedId={selectedId}
          onOpen={onOpen}
          onReturn={onReturn}
          onPhotos={onPhotos}
        />
      )}
    </div>
  );
}

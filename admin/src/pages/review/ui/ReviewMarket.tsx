import { ResponsiveDialog, Skeleton } from "@pm/ui";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  firstStep,
  isEditable,
  stepRows,
  useReviewRows,
  type ReviewRights,
} from "@/entities/review";
import { fromReviewRow, PhotoViewer } from "@/features/photo-viewer";
import { ReturnRowDialog } from "@/features/review-actions";
import type { ReviewRow, ReviewStore, Wave } from "@/shared/api";
import { QueryErrorState } from "@/shared/ui";
import { MarketHeader } from "@/widgets/review-market-header";
import { RowPanel } from "@/widgets/review-row-panel";
import { ReviewSteps } from "@/widgets/review-steps";
import type { ReviewLocation } from "../model/use-review-location";

interface ReviewMarketProps {
  store: ReviewStore;
  wave: Wave;
  /** Сбор маркета: «KVI · 28–30 дек». */
  collection: string;
  can: ReviewRights;
  location: ReviewLocation;
  onNextMarket: (() => void) | null;
}

/** Открытый маркет: шапка, шаги проверки и окна поверх них — подробности строки, фото, возврат. */
export function ReviewMarket({
  store,
  wave,
  collection,
  can,
  location,
  onNextMarket,
}: ReviewMarketProps) {
  const { t } = useTranslation();
  const query = useReviewRows(store.task_id, "all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<{ row: ReviewRow; index: number } | null>(null);
  const [returning, setReturning] = useState<ReviewRow | null>(null);
  const editable = isEditable(store, can);
  const rows = query.data;
  const suggested = rows ? firstStep(stepRows(rows), editable) : null;
  // Первый открытый шаг закрепляется в адресе: иначе после последнего решения экран сам перешёл бы
  // дальше. Маркет закрепляется раньше: две записи в адрес за один проход затёрли бы друг друга.
  const { step, taskId, openStep } = location;
  useEffect(() => {
    if (step === null && taskId !== null && suggested !== null) openStep(suggested);
  }, [step, taskId, suggested, openStep]);
  const current = step ?? suggested;
  const selected = rows?.find((row) => row.id === selectedId) ?? null;
  const openPhotos = (row: ReviewRow, index: number) => setViewing({ row, index });

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <MarketHeader store={store} collection={collection} basketId={wave.basket.id} />
      {query.error ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} variant="block" />
      ) : rows && current ? (
        <ReviewSteps
          store={store}
          rows={rows}
          can={can}
          closed={wave.status === "closed"}
          step={current}
          onStep={openStep}
          onNextMarket={onNextMarket}
          selectedId={selectedId}
          onOpen={setSelectedId}
          onReturn={setReturning}
          onPhotos={openPhotos}
        />
      ) : (
        <Skeleton className="h-64 w-full rounded-card" />
      )}
      <ResponsiveDialog
        open={selected !== null}
        onOpenChange={(open) => (open ? undefined : setSelectedId(null))}
        title={t("review_screen.details_title")}
        closeLabel={t("header.close")}
      >
        {selected ? (
          <RowPanel
            row={selected}
            editable={editable}
            canThank={can.edit}
            onReturn={setReturning}
            onPhotos={openPhotos}
          />
        ) : null}
      </ResponsiveDialog>
      {viewing ? (
        <PhotoViewer
          photos={fromReviewRow(viewing.row, store)}
          index={viewing.index}
          onIndexChange={(index) => setViewing({ ...viewing, index })}
          onClose={() => setViewing(null)}
        />
      ) : null}
      <ReturnRowDialog
        row={returning}
        onOpenChange={(open) => (open ? undefined : setReturning(null))}
      />
    </div>
  );
}

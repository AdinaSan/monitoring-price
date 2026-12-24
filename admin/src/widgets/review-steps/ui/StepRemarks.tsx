import { EmptyState } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { ReviewRow } from "@/shared/api";
import { type OpenRowPhotos, RemarkItem } from "@/widgets/review-rows";
import type { MarketReview } from "../model/use-market-review";

export interface StepRowHandlers {
  selectedId: string | null;
  onOpen: (rowId: string) => void;
  onReturn: (row: ReviewRow) => void;
  onPhotos: OpenRowPhotos;
}

interface StepRemarksProps extends StepRowHandlers {
  review: MarketReview;
}

/** Шаг 1: только строки, которые отметила система, и возвращённые оператору — по одной карточке. */
export function StepRemarks({ review, onOpen, onReturn, onPhotos }: StepRemarksProps) {
  const { t } = useTranslation();
  const { rows, corrected, editable, states } = review;
  const open = rows.openRemarks.length;
  if (rows.remarks.length === 0) {
    const started = rows.clean.length > 0;
    return (
      <EmptyState
        title={t(started ? "review_steps.remarks_none" : "review_steps.empty")}
        description={started ? t("review_steps.remarks_none_text") : undefined}
      />
    );
  }
  return (
    <>
      <div className="flex flex-col gap-1">
        <p role="status" className="text-body-strong tnum">
          {open > 0
            ? t("review_steps.remarks_left", { count: open, total: rows.remarks.length })
            : states.remarks.done
              ? t("review_steps.remarks_done")
              : null}
        </p>
        {editable && open > 0 ? (
          <p className="text-body text-text-secondary">{t("review_steps.remarks_text")}</p>
        ) : null}
        {rows.waiting.length > 0 ? (
          <p className="text-body text-text-secondary">
            {t("review_steps.waiting_note", { count: rows.waiting.length })}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-3">
        {rows.remarks.map((row) => (
          <RemarkItem
            key={row.id}
            row={row}
            corrected={corrected.has(row.id)}
            editable={editable}
            onReturn={onReturn}
            onOpen={onOpen}
            onPhotos={onPhotos}
          />
        ))}
      </div>
    </>
  );
}

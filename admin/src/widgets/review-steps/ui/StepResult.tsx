import { useState } from "react";
import { useTranslation } from "react-i18next";
import { RowsDisclosure } from "@/widgets/review-rows";
import type { MarketReview } from "../model/use-market-review";
import { OutcomeNote } from "./OutcomeNote";
import type { StepRowHandlers } from "./StepRemarks";

interface StepResultProps extends StepRowHandlers {
  review: MarketReview;
  /** Перейти к строкам: решить замечания, принять остальное или выбрать, что вернуть. */
  onRemarks: () => void;
  onClean: (openList: boolean) => void;
}

/** Шаг 3: что получилось числами, чем закончить маркет и неотмеченные товары одной строкой. */
export function StepResult({
  review,
  onRemarks,
  onClean,
  selectedId,
  onOpen,
  onPhotos,
}: StepResultProps) {
  const { t } = useTranslation();
  const [listOpen, setListOpen] = useState(false);
  const { rows, corrected } = review;
  const count = rows.notMarked.length;
  const numbers = [
    ["num_accepted", rows.accepted.length],
    ["num_fixed", corrected.size],
    ["num_returned", rows.waiting.length],
    ["num_not_marked", count],
  ] as const;
  return (
    <>
      <dl className="flex flex-col divide-y divide-border @xl:grid @xl:grid-cols-4 @xl:gap-3 @xl:divide-y-0">
        {numbers.map(([key, value]) => (
          <div
            key={key}
            className="flex items-center justify-between gap-3 py-2 @xl:flex-col-reverse @xl:items-start @xl:justify-end @xl:gap-1 @xl:rounded-field @xl:bg-surface-2 @xl:p-3"
          >
            <dt className="text-body text-text-secondary @xl:text-label">
              {t(`review_steps.${key}`)}
            </dt>
            <dd className="text-body-strong tnum @xl:text-section-title">{value}</dd>
          </div>
        ))}
      </dl>
      <OutcomeNote review={review} onRemarks={onRemarks} onClean={onClean} />
      {count > 0 ? (
        <RowsDisclosure
          open={listOpen}
          onOpenChange={setListOpen}
          showLabel={t("review_steps.not_marked_show", { count })}
          hideLabel={t("review_steps.not_marked_hide", { count })}
          rows={rows.notMarked}
          selectedId={selectedId}
          onOpen={onOpen}
          onPhotos={onPhotos}
        />
      ) : null}
    </>
  );
}

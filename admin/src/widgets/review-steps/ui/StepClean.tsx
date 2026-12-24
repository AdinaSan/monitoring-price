import { appIcons, EmptyState, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { RowsDisclosure } from "@/widgets/review-rows";
import type { MarketReview } from "../model/use-market-review";
import type { StepRowHandlers } from "./StepRemarks";

interface StepCleanProps extends StepRowHandlers {
  review: MarketReview;
  listOpen: boolean;
  onListOpen: (open: boolean) => void;
}

/** Шаг 2: сколько товаров без замечаний и свёрнутый список; принимаются все одной кнопкой. */
export function StepClean({
  review,
  listOpen,
  onListOpen,
  selectedId,
  onOpen,
  onPhotos,
}: StepCleanProps) {
  const { t } = useTranslation();
  const { clean, toAccept, remarks } = review.rows;
  const accepted = clean.length - toAccept.length;
  if (clean.length === 0) {
    return (
      <EmptyState
        title={t(remarks.length > 0 ? "review_steps.clean_none" : "review_steps.empty")}
      />
    );
  }
  return (
    <>
      <div className="flex flex-col gap-2">
        {toAccept.length > 0 ? (
          <p className="text-item">{t("review_steps.clean_left", { count: toAccept.length })}</p>
        ) : null}
        {accepted > 0 ? (
          <p role="status" className="flex items-center gap-2 text-item font-bold tnum">
            <Icon icon={appIcons.success} className="text-status-approved-fg" />
            {t("review_steps.clean_accepted", { count: accepted })}
          </p>
        ) : null}
      </div>
      <RowsDisclosure
        open={listOpen}
        onOpenChange={onListOpen}
        showLabel={t("review_steps.show_rows")}
        hideLabel={t("review_steps.hide_rows")}
        rows={clean}
        selectedId={selectedId}
        onOpen={onOpen}
        onPhotos={onPhotos}
      />
    </>
  );
}

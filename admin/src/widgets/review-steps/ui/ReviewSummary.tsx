import { useTranslation } from "react-i18next";
import { REVIEW_STEPS, type ReviewStep } from "@/entities/review";
import { StepSummary } from "@/shared/ui";
import { outcomeSummary } from "../model/outcome-text";
import type { MarketReview } from "../model/use-market-review";

interface ReviewSummaryProps {
  review: MarketReview;
  onStep: (step: ReviewStep) => void;
}

/** «Итог» сбоку: три шага, каждый одной строкой. */
export function ReviewSummary({ review, onStep }: ReviewSummaryProps) {
  const { t } = useTranslation();
  const { rows, outcome, states } = review;
  const remarks = (): string => {
    if (rows.openRemarks.length > 0) {
      return t("review_steps.remarks_left", {
        count: rows.openRemarks.length,
        total: rows.remarks.length,
      });
    }
    if (rows.waiting.length > 0) return t("review_steps.waiting", { count: rows.waiting.length });
    if (rows.remarks.length > 0) return t("review_steps.remarks_done");
    return t(rows.clean.length > 0 ? "review_steps.remarks_none" : "review_steps.empty");
  };
  const clean = (): string => {
    if (rows.toAccept.length > 0) {
      return t("review_steps.clean_not_accepted", { count: rows.toAccept.length });
    }
    if (rows.clean.length > 0)
      return t("review_steps.clean_accepted", { count: rows.clean.length });
    return t(rows.remarks.length > 0 ? "review_steps.clean_none" : "review_steps.empty");
  };
  const text: Record<ReviewStep, string> = {
    remarks: remarks(),
    clean: clean(),
    result: outcomeSummary(outcome, t),
  };
  return (
    <StepSummary
      title={t("review_steps.summary_title")}
      onStep={onStep}
      items={REVIEW_STEPS.map((step) => ({
        key: step,
        title: t(`review_steps.step_${step}`),
        text: text[step],
        done: states[step].done,
      }))}
    />
  );
}

import { appIcons, Button, Card, CardTitle, Icon } from "@pm/ui";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { REVIEW_STEPS, type ReviewRights, type ReviewStep } from "@/entities/review";
import type { ReviewRow, ReviewStore } from "@/shared/api";
import { StepBar, StepFooter } from "@/shared/ui";
import { useAcceptClean } from "../model/use-accept-clean";
import { useMarketReview } from "../model/use-market-review";
import { FinalButton } from "./FinalButton";
import { ReviewSummary } from "./ReviewSummary";
import { StepClean } from "./StepClean";
import { StepRemarks, type StepRowHandlers } from "./StepRemarks";
import { StepResult } from "./StepResult";

export interface ReviewStepsProps extends StepRowHandlers {
  store: ReviewStore;
  rows: readonly ReviewRow[];
  can: ReviewRights;
  /** Срок сбора прошёл: оператор уже ничего не внесёт. */
  closed: boolean;
  step: ReviewStep;
  onStep: (step: ReviewStep) => void;
  /** Открыть следующий маркет с работой; null — такого нет. */
  onNextMarket: (() => void) | null;
}

/**
 * Проверка маркета по шагам: «Замечания» → «Без замечаний» → «Итог». На экране один шаг с одной
 * главной кнопкой, рядом — что уже сделано. Права и запреты приходят с сервера.
 */
export function ReviewSteps({
  store,
  rows,
  can,
  closed,
  step,
  onStep,
  onNextMarket,
  ...handlers
}: ReviewStepsProps) {
  const { t } = useTranslation();
  const review = useMarketReview({ store, rows, can, closed });
  const { toAccept } = review.rows;
  const acceptClean = useAcceptClean(toAccept);
  const [cleanOpen, setCleanOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef(step);
  // Новый шаг читается с начала: фокус и прокрутка — к его заголовку.
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    heading.current?.focus();
  }, [step]);

  const index = REVIEW_STEPS.indexOf(step);
  const previous = REVIEW_STEPS[index - 1];
  const next = REVIEW_STEPS[index + 1];

  return (
    <div className="@container flex flex-col gap-5">
      <StepBar
        label={t("review_steps.steps_label")}
        doneLabel={t("review_steps.step_done")}
        current={step}
        onStep={onStep}
        items={REVIEW_STEPS.map((key) => ({
          key,
          title: t(`review_steps.step_${key}`),
          ...review.states[key],
        }))}
      />
      <div className="grid grid-cols-1 items-start gap-5 @3xl:grid-cols-[minmax(0,1fr)_18rem]">
        <Card aria-label={t(`review_steps.title_${step}`)} className="@container min-w-0">
          <CardTitle ref={heading} tabIndex={-1} className="scroll-mt-24 outline-none">
            {t(`review_steps.title_${step}`)}
          </CardTitle>
          {step === "remarks" ? <StepRemarks review={review} {...handlers} /> : null}
          {step === "clean" ? (
            <StepClean
              review={review}
              listOpen={cleanOpen}
              onListOpen={setCleanOpen}
              {...handlers}
            />
          ) : null}
          {step === "result" ? (
            <StepResult
              review={review}
              onRemarks={() => onStep("remarks")}
              onClean={(openList) => {
                if (openList) setCleanOpen(true);
                onStep("clean");
              }}
              {...handlers}
            />
          ) : null}
          <StepFooter
            backLabel={t("review_steps.back")}
            onBack={previous ? () => onStep(previous) : null}
          >
            {step === "clean" && review.editable && toAccept.length > 0 ? (
              <Button loading={acceptClean.pending} onClick={acceptClean.accept}>
                <Icon icon={appIcons.check} />
                {t("review_steps.accept_all", { count: toAccept.length })}
              </Button>
            ) : next ? (
              <Button onClick={() => onStep(next)}>{t("review_steps.next")}</Button>
            ) : (
              <FinalButton store={store} outcome={review.outcome} onNextMarket={onNextMarket} />
            )}
          </StepFooter>
        </Card>
        <div className="min-w-0 @3xl:sticky @3xl:top-24">
          <ReviewSummary review={review} onStep={onStep} />
        </div>
      </div>
    </div>
  );
}

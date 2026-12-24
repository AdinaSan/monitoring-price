import { useTranslation } from "react-i18next";
import { StepSummary } from "@/shared/ui";
import type { Wizard } from "../model/use-wizard";
import { STEPS } from "../model/wizard-state";

/** «Итог»: каждый шаг одной строкой, а у начатых — чего не хватает; нажатие открывает шаг. */
export function WizardSummary({ wizard }: { wizard: Wizard }) {
  const { t } = useTranslation();
  const { problems, summary, tried, isLast, ready, goTo } = wizard;
  return (
    <StepSummary
      title={t("basket_wizard.summary_title")}
      onStep={goTo}
      items={STEPS.map((step) => ({
        key: step,
        title: t(`basket_wizard.title_${step}`),
        text: summary[step] ?? t("basket_wizard.not_filled"),
        done: problems[step].length === 0,
        problem: tried.has(step) || isLast ? problems[step][0] : undefined,
      }))}
    >
      {isLast ? (
        <p className="text-label text-text-secondary">
          {t(ready ? "basket_wizard.all_ready" : "basket_wizard.not_ready")}
        </p>
      ) : null}
    </StepSummary>
  );
}

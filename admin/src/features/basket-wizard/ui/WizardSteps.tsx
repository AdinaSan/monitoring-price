import { useTranslation } from "react-i18next";
import { StepBar } from "@/shared/ui";
import type { StepProblems } from "../model/validate";
import { STEPS, type Step } from "../model/wizard-state";

interface WizardStepsProps {
  current: Step;
  problems: StepProblems;
  tried: ReadonlySet<Step>;
  onStep: (step: Step) => void;
}

/** Номера шагов: можно перейти на любой, у пройденных и заполненных — галочка. */
export function WizardSteps({ current, problems, tried, onStep }: WizardStepsProps) {
  const { t } = useTranslation();
  return (
    <StepBar
      label={t("basket_wizard.steps_label")}
      doneLabel={t("basket_wizard.step_done")}
      current={current}
      onStep={onStep}
      items={STEPS.map((step) => ({
        key: step,
        title: t(`basket_wizard.step_${step}`),
        done: tried.has(step) && problems[step].length === 0,
      }))}
    />
  );
}

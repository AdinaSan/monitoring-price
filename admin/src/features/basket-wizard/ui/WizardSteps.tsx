import { appIcons, cn, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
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
    <nav aria-label={t("basket_wizard.steps_label")}>
      <ol className="grid grid-cols-4 gap-1 rounded-field bg-surface-2 p-1">
        {STEPS.map((step, index) => {
          const active = step === current;
          const done = !active && tried.has(step) && problems[step].length === 0;
          return (
            <li key={step}>
              <button
                type="button"
                aria-current={active ? "step" : undefined}
                onClick={() => onStep(step)}
                className={cn(
                  "flex min-h-tap w-full cursor-pointer flex-col items-center justify-center gap-x-2 rounded-tag px-2 py-1 text-body-strong sm:flex-row",
                  "focus-visible:focus-ring",
                  active ? "bg-surface-1 text-ink" : "text-text-secondary hover:text-ink",
                )}
              >
                {done ? (
                  <Icon icon={appIcons.success} className="text-status-approved-fg" />
                ) : (
                  <span className="tnum">{index + 1}</span>
                )}
                {t(`basket_wizard.step_${step}`)}
                {done ? <span className="sr-only"> — {t("basket_wizard.step_done")}</span> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

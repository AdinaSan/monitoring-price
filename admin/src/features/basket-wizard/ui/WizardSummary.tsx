import { appIcons, Card, CardTitle, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { Wizard } from "../model/use-wizard";
import { STEPS } from "../model/wizard-state";

/** «Итог»: каждый шаг одной строкой, а у начатых — чего не хватает; нажатие открывает шаг. */
export function WizardSummary({ wizard }: { wizard: Wizard }) {
  const { t } = useTranslation();
  const { problems, summary, tried, isLast, ready, goTo } = wizard;
  return (
    <Card aria-label={t("basket_wizard.summary_title")} className="gap-3 md:p-5">
      <CardTitle>{t("basket_wizard.summary_title")}</CardTitle>
      <ul className="flex flex-col divide-y divide-border">
        {STEPS.map((step) => {
          const problem = tried.has(step) || isLast ? problems[step][0] : undefined;
          const done = problems[step].length === 0;
          return (
            <li key={step}>
              <button
                type="button"
                onClick={() => goTo(step)}
                className="flex min-h-tap w-full cursor-pointer items-start gap-3 rounded-tag py-3 text-left focus-visible:focus-ring"
              >
                {done ? (
                  <Icon icon={appIcons.success} className="text-status-approved-fg" />
                ) : (
                  <span
                    aria-hidden
                    className="size-icon shrink-0 rounded-full border-2 border-current text-text-secondary"
                  />
                )}
                <span className="flex min-w-0 flex-1 flex-col break-words">
                  <span className="text-body-strong">{t(`basket_wizard.title_${step}`)}</span>
                  <span className="text-body text-text-secondary">
                    {summary[step] ?? t("basket_wizard.not_filled")}
                  </span>
                  {problem ? <span className="text-label text-brand-red">{problem}</span> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {isLast ? (
        <p className="text-label text-text-secondary">
          {t(ready ? "basket_wizard.all_ready" : "basket_wizard.not_ready")}
        </p>
      ) : null}
    </Card>
  );
}

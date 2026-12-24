import { Button } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { StepFooter } from "@/shared/ui";
import type { Wizard } from "../model/use-wizard";

/** Кнопки шага мастера. Над ними — чего не хватает, чтобы идти дальше. */
export function WizardFooter({ wizard }: { wizard: Wizard }) {
  const { t } = useTranslation();
  const { step, tried, problems, isLast, ready, pending } = wizard;
  return (
    <StepFooter
      backLabel={t("basket_wizard.back")}
      onBack={wizard.back}
      backDisabled={pending}
      problem={tried.has(step) ? problems[step][0] : undefined}
    >
      {isLast ? (
        <Button disabled={!ready} loading={pending} onClick={wizard.launch}>
          {t("basket_wizard.launch")}
        </Button>
      ) : (
        <Button onClick={wizard.next}>{t("basket_wizard.next")}</Button>
      )}
    </StepFooter>
  );
}

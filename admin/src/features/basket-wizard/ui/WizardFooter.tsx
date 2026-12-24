import { Button } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { Wizard } from "../model/use-wizard";

/** Кнопки шага; на телефоне остаются у нижнего края экрана. Над ними — чего не хватает, чтобы идти дальше. */
export function WizardFooter({ wizard }: { wizard: Wizard }) {
  const { t } = useTranslation();
  const { step, tried, problems, isLast, ready, pending } = wizard;
  const problem = tried.has(step) ? problems[step][0] : undefined;
  return (
    <div className="flex flex-col gap-3 border-t border-border bg-surface-1 pt-4 max-md:sticky max-md:bottom-0 max-md:z-10 max-md:-mx-4 max-md:-mb-4 max-md:rounded-b-card max-md:px-4 max-md:pb-[max(1rem,env(safe-area-inset-bottom))]">
      {problem ? (
        <p role="alert" className="text-body text-brand-red">
          {problem}
        </p>
      ) : null}
      <div className="flex justify-between gap-3">
        {wizard.back ? (
          <Button variant="secondary" disabled={pending} onClick={wizard.back}>
            {t("basket_wizard.back")}
          </Button>
        ) : (
          <span />
        )}
        {isLast ? (
          <Button disabled={!ready} loading={pending} onClick={wizard.launch}>
            {t("basket_wizard.launch")}
          </Button>
        ) : (
          <Button onClick={wizard.next}>{t("basket_wizard.next")}</Button>
        )}
      </div>
    </div>
  );
}

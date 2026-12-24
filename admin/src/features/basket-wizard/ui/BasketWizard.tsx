import { Banner, Button, Card, CardTitle } from "@pm/ui";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { ROUTES } from "@/shared/config/routes";
import { BackLink, PageTitle, QueryErrorState, RowsSkeleton } from "@/shared/ui";
import type { Directory } from "../model/plan";
import { useDirectory } from "../model/use-directory";
import { useWizard, type Wizard } from "../model/use-wizard";
import { LeaveGuard } from "./LeaveGuard";
import { StepWhat } from "./StepWhat";
import { StepWhen } from "./StepWhen";
import { StepWhere } from "./StepWhere";
import { StepWho } from "./StepWho";
import { WizardFooter } from "./WizardFooter";
import { WizardSteps } from "./WizardSteps";
import { WizardSummary } from "./WizardSummary";

function StepFields({ wizard, directory }: { wizard: Wizard; directory: Directory }) {
  switch (wizard.step) {
    case "what":
      return <StepWhat wizard={wizard} />;
    case "where":
      return (
        <StepWhere
          wizard={wizard}
          groups={directory.groups}
          withoutStores={directory.withoutStores}
        />
      );
    case "who":
      return <StepWho wizard={wizard} />;
    case "when":
      return <StepWhen wizard={wizard} />;
  }
}

function WizardForm({ directory }: { directory: Directory }) {
  const { t } = useTranslation();
  const wizard = useWizard(directory);
  const { step } = wizard;
  const heading = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef(step);
  // Новый шаг читается с начала: фокус и прокрутка — к его заголовку.
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    heading.current?.focus();
  }, [step]);

  return (
    <div className="@container flex flex-col gap-5">
      <BackLink to={ROUTES.settingsBaskets}>{t("baskets.back")}</BackLink>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle size="sub">{wizard.state.name.trim() || t("basket_wizard.new_title")}</PageTitle>
        <Button
          variant="ghost"
          className="px-0"
          disabled={wizard.pending}
          onClick={wizard.saveDraft}
        >
          {t("basket_wizard.save_draft")}
        </Button>
      </header>
      <WizardSteps
        current={step}
        problems={wizard.problems}
        tried={wizard.tried}
        onStep={wizard.goTo}
      />
      <div className="grid grid-cols-1 items-start gap-5 @3xl:grid-cols-[minmax(0,1fr)_18rem]">
        <Card aria-label={t(`basket_wizard.title_${step}`)} className="min-w-0">
          <CardTitle ref={heading} tabIndex={-1} className="scroll-mt-24 outline-none">
            {t(`basket_wizard.title_${step}`)}
          </CardTitle>
          {wizard.serverError ? <Banner variant="error">{wizard.serverError}</Banner> : null}
          <StepFields wizard={wizard} directory={directory} />
          <WizardFooter wizard={wizard} />
        </Card>
        <div className="min-w-0 @3xl:sticky @3xl:top-24">
          <WizardSummary wizard={wizard} />
        </div>
      </div>
      <LeaveGuard hasUnsaved={wizard.hasUnsaved} />
    </div>
  );
}

/** Мастер новой корзины «Что → Где → Кто → Когда» (Q-61). */
export function BasketWizard() {
  const { t } = useTranslation();
  const { directory, error, retry } = useDirectory();
  if (directory) return <WizardForm directory={directory} />;
  return (
    <div className="flex flex-col gap-5">
      <BackLink to={ROUTES.settingsBaskets}>{t("baskets.back")}</BackLink>
      <PageTitle size="sub">{t("basket_wizard.new_title")}</PageTitle>
      {error ? (
        <QueryErrorState error={error} onRetry={retry} variant="block" />
      ) : (
        <RowsSkeleton size="card" />
      )}
    </div>
  );
}

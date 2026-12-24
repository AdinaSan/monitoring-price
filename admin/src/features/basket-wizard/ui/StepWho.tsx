import { Banner, Button, ChoiceCheckbox, ChoiceList } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { regionName, regionsLabel } from "@/entities/region";
import { useLocale } from "@/shared/i18n";
import { MetaParts } from "@/shared/ui";
import type { Wizard } from "../model/use-wizard";
import { toggleOperator } from "../model/wizard-state";

/** «Кто проверяет»: операторы выбранных регионов; регион без оператора — предупреждение. */
export function StepWho({ wizard }: { wizard: Wizard }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { state, update, plan, goTo } = wizard;
  if (plan.lines.length === 0) {
    return (
      <Banner
        action={
          <Button variant="link" onClick={() => goTo("where")}>
            {t("basket_wizard.who_where_action")}
          </Button>
        }
      >
        {t("basket_wizard.who_where_first")}
      </Banner>
    );
  }
  return (
    <>
      <p className="text-body text-text-secondary">{t("basket_wizard.who_lead")}</p>
      {plan.operators.length === 0 ? (
        <Banner variant="warning">{t("basket_wizard.who_none")}</Banner>
      ) : (
        <ChoiceList
          aria-label={t("basket_wizard.title_who")}
          className="overflow-hidden rounded-card border border-border px-4"
        >
          {plan.operators.map(({ operator, places }) => (
            <ChoiceCheckbox
              key={operator.id}
              label={operator.full_name}
              meta={
                <MetaParts
                  parts={[
                    regionsLabel(operator, t, locale),
                    t("basket_wizard.places_count", { count: places }),
                  ]}
                />
              }
              checked={state.operatorIds.includes(operator.id)}
              onCheckedChange={(next) =>
                update((current) => toggleOperator(current, operator.id, next === true))
              }
            />
          ))}
        </ChoiceList>
      )}
      {plan.chosenOperators.length > 0
        ? plan.regionsWithoutOperator.map((region) => (
            <Banner key={region.id} variant="warning">
              {t("basket_wizard.who_region_gap", { region: regionName(region, locale) })}
            </Banner>
          ))
        : null}
      {plan.hiddenOperators > 0 ? (
        <p className="text-label text-text-secondary">
          {t("basket_wizard.who_hidden", { count: plan.hiddenOperators })}
        </p>
      ) : null}
    </>
  );
}

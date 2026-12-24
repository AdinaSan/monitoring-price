import type { Locale } from "@pm/i18n";
import type { TFunction } from "i18next";
import { setName, waveDatesErrors } from "@/entities/basket";
import { regionName } from "@/entities/region";
import { directorySet, goodsProblem } from "@/features/basket-goods";
import { COMPOSITION_LIST_MAX, type CompositionCounts } from "@/shared/api";
import type { Plan } from "./plan";
import type { Step, WizardState } from "./wizard-state";

export type StepProblems = Readonly<Record<Step, readonly string[]>>;

interface ValidationContext {
  plan: Plan;
  /** Что в составе; `undefined` — ещё считается. */
  counts: CompositionCounts | undefined;
  t: TFunction;
  locale: Locale;
}

function whatProblems(state: WizardState, { counts, t }: ValidationContext): string[] {
  const problem = goodsProblem(state.kind, state.goods);
  const set = directorySet(state.kind, state.goods);
  return [
    ...(problem === null ? [] : [t(`basket_wizard.${problem}`, { max: COMPOSITION_LIST_MAX })]),
    ...(set !== null && counts?.skus === 0
      ? [t("basket_wizard.set_empty", { set: setName(set, t) })]
      : []),
    ...(state.name.trim() === "" ? [t("basket_wizard.err_name")] : []),
  ];
}

function whereProblems({ plan, t, locale }: ValidationContext): string[] {
  if (plan.lines.length === 0) return [t("basket_wizard.err_where")];
  return plan.anchors
    .filter((anchor) => anchor.chosen === null)
    .map(({ region }) => t("basket_wizard.err_anchor", { region: regionName(region, locale) }));
}

function whoProblems({ plan, t, locale }: ValidationContext): string[] {
  if (plan.chosenOperators.length === 0) return [t("basket_wizard.err_who")];
  return plan.regionsWithoutOperator.map((region) =>
    t("basket_wizard.err_who_region", { region: regionName(region, locale) }),
  );
}

function whenProblems({ dates }: WizardState, t: TFunction): string[] {
  if (dates.start === "" || dates.end === "") return [t("basket_wizard.err_dates")];
  return Object.values(waveDatesErrors(dates, t));
}

/** Чего не хватает на каждом шаге; пустой список — шаг заполнен. */
export function wizardProblems(state: WizardState, context: ValidationContext): StepProblems {
  return {
    what: whatProblems(state, context),
    where: whereProblems(context),
    who: whoProblems(context),
    when: whenProblems(state, context.t),
  };
}

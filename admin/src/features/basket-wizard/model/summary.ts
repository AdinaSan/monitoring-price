import { formatDateRange, type Locale } from "@pm/i18n";
import type { TFunction } from "i18next";
import { goodsSource, repeatTerms, waveLength } from "@/entities/basket";
import { directorySet, isOwnList } from "@/features/basket-goods";
import type { CompositionCounts } from "@/shared/api";
import { shortList } from "@/shared/lib/short-list";
import type { Plan } from "./plan";
import type { Step, WizardState } from "./wizard-state";

const SEPARATOR = " · ";

interface SummaryContext {
  plan: Plan;
  counts: CompositionCounts | undefined;
  t: TFunction;
  locale: Locale;
}

function whatSummary({ kind, goods }: WizardState, { counts, t }: SummaryContext): string | null {
  const set = directorySet(kind, goods);
  const own = isOwnList(kind, goods);
  if (set === null && (!own || goods.skus.length === 0)) return null;
  const count = set === null ? goods.skus.length : counts?.skus;
  const source = goodsSource({ composition: "list", set_code: set, active_version: null }, t);
  return count === undefined
    ? source
    : [source, t("basket_wizard.sku_count", { count })].join(SEPARATOR);
}

function whereSummary({ plan, t }: SummaryContext): string | null {
  if (plan.lines.length === 0) return null;
  const names = plan.groups.map((group) => group.competitor.name);
  return [t("basket_wizard.places_count", { count: plan.lines.length }), shortList(names, t)].join(
    SEPARATOR,
  );
}

function whenSummary({ kind, dates }: WizardState, { t, locale }: SummaryContext): string | null {
  if ((waveLength(dates) ?? 0) < 1) return null;
  const range = formatDateRange(dates.start, dates.end, locale);
  return `${range}, ${repeatTerms(kind, dates.repeat, t)}`;
}

/** Каждый шаг одной строкой для «Итога»; `null` — не заполнено. */
export function wizardSummary(
  state: WizardState,
  context: SummaryContext,
): Readonly<Record<Step, string | null>> {
  const operators = context.plan.chosenOperators.map((operator) => operator.full_name);
  return {
    what: whatSummary(state, context),
    where: whereSummary(context),
    who: operators.length === 0 ? null : shortList(operators, context.t),
    when: whenSummary(state, context),
  };
}

import { appIcons, Card, CardDescription, CardHeader, CardTitle, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { Basket } from "@/shared/api";
import { basketImportPath } from "@/shared/config/routes";
import { SECTION_ID } from "../model/sections";

const LINK_CLASS = "inline-flex min-h-tap items-center text-body-strong underline";

/** Что ещё не настроено у корзины; всё готово — блока нет. */
export function BasketReadiness({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  // Сети привязанных маркетов не в конкурентах: волну создать не из чего, хотя маркеты есть.
  const missingChains =
    basket.collectable_stores_count === 0 && basket.uncollected_chains.length > 0;
  const steps = [
    { id: "version", done: basket.active_version !== null, to: basketImportPath(basket.id) },
    {
      id: "competitors",
      done: basket.competitors_count > 0 && !missingChains,
      anchor: SECTION_ID.competitors,
    },
    {
      id: "stores",
      done: basket.collectable_stores_count > 0 || missingChains,
      anchor: SECTION_ID.stores,
    },
    { id: "operators", done: basket.operators.length > 0, anchor: SECTION_ID.operators },
    { id: "schedule", done: basket.schedule?.is_active === true, anchor: SECTION_ID.schedule },
  ] as const;
  if (steps.every((step) => step.done)) return null;

  return (
    <Card aria-label={t("baskets.ready_title")}>
      <CardHeader>
        <CardTitle>{t("baskets.ready_title")}</CardTitle>
        <CardDescription>{t("baskets.ready_lead")}</CardDescription>
      </CardHeader>
      <ul className="flex flex-col divide-y divide-border">
        {steps.map((step) => (
          <li key={step.id} className="flex items-center gap-3 py-1">
            {step.done ? (
              <Icon icon={appIcons.success} className="text-status-approved-fg" />
            ) : (
              <span
                aria-hidden
                className="size-icon shrink-0 rounded-full border-2 border-current text-text-secondary"
              />
            )}
            {step.done ? (
              <span className="flex min-h-tap items-center text-body text-text-secondary">
                {t(`baskets.ready_${step.id}`)}
                <span className="sr-only"> — {t("baskets.ready_done")}</span>
              </span>
            ) : "to" in step ? (
              <Link to={step.to} className={LINK_CLASS}>
                {t(`baskets.ready_${step.id}`)}
              </Link>
            ) : (
              <a href={`#${step.anchor}`} className={LINK_CLASS}>
                {t(`baskets.ready_${step.id}`)}
              </a>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

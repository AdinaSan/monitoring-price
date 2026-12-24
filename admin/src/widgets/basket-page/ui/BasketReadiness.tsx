import { appIcons, Button, Card, CardDescription, CardHeader, CardTitle, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { Basket } from "@/shared/api";
import { readinessSteps, type Part } from "../model/readiness";

interface BasketReadinessProps {
  basket: Basket;
  /** Открыть часть корзины, где это заполняют. */
  onOpen: (part: Part) => void;
}

/** Что ещё не настроено у корзины; всё готово — блока нет. */
export function BasketReadiness({ basket, onOpen }: BasketReadinessProps) {
  const { t } = useTranslation();
  const steps = readinessSteps(basket);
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
            ) : (
              <Button variant="link" onClick={() => onOpen(step.part)}>
                {t(`baskets.ready_${step.id}`)}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

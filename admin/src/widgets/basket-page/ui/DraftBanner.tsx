import { Button, Card, CardTitle, toast } from "@pm/ui";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { scheduleToRequest, useSaveSchedule } from "@/entities/basket";
import { describeError, type Basket, type BasketSchedule } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { readinessSteps } from "../model/readiness";

/** Черновик: сборы начнутся после «Запустить»; пока чего-то не хватает, кнопка выключена с причиной. */
export function DraftBanner({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const reasonId = useId();
  const save = useSaveSchedule(basket.id);
  const { schedule } = basket;
  const missing = readinessSteps(basket)
    .filter((step) => !step.done)
    .map((step) => t(`baskets.ready_${step.id}`))
    .map((text) => text.charAt(0).toLocaleLowerCase(locale) + text.slice(1));
  const blocked = missing.length > 0 || schedule === null;

  const launch = async (current: BasketSchedule) => {
    try {
      await save.mutateAsync(scheduleToRequest(current, true));
      toast.success(t("basket_wizard.draft_launched"));
    } catch (error) {
      toast.error(describeError(error, locale));
    }
  };

  return (
    <Card
      aria-label={t("basket_wizard.state_draft")}
      className="gap-3 bg-surface-2 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <CardTitle>{t("basket_wizard.draft_title")}</CardTitle>
        {blocked ? (
          <p id={reasonId} className="text-body text-text-secondary">
            {t("basket_wizard.draft_missing", { list: missing.join(", ") })}
          </p>
        ) : null}
      </div>
      <Button
        className="shrink-0"
        disabled={blocked}
        loading={save.isPending}
        aria-describedby={blocked ? reasonId : undefined}
        onClick={() => {
          if (schedule !== null) void launch(schedule);
        }}
      >
        {t("basket_wizard.launch")}
      </Button>
    </Card>
  );
}

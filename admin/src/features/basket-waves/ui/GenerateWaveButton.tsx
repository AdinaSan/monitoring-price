import { appIcons, Banner, Button, Icon } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { DateField, useGenerateWave } from "@/entities/basket";
import { COLLECTION_DAYS_MAX, type Basket, type GenerateWaveResult } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { wavePeriod } from "@/shared/lib/format-values";
import { addDays, todayInTashkent } from "@/shared/lib/iso-date";
import { ConfirmAction } from "@/shared/ui";

function isGenerateResult(value: unknown): value is GenerateWaveResult {
  return typeof value === "object" && value !== null && "created" in value && "wave" in value;
}

/** «Создать волну сейчас» (суперадмин): подтверждение, при желании — свой последний день сбора; `created = false` — «волна уже есть». */
export function GenerateWaveButton({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  const generate = useGenerateWave(basket.id);
  const { locale } = useLocale();
  const today = todayInTashkent();
  const [open, setOpen] = useState(false);
  const [endDate, setEndDate] = useState("");
  const [result, setResult] = useState<GenerateWaveResult | null>(null);

  const openDialog = () => {
    setEndDate("");
    setOpen(true);
  };
  const run = async () => {
    const created = await generate.mutateAsync(endDate === "" ? {} : { end_date: endDate });
    setResult(created);
    return created;
  };
  const message = (value: unknown) =>
    isGenerateResult(value) && !value.created
      ? t("baskets.generate_exists")
      : t("baskets.generate_created");

  return (
    <div className="flex flex-col gap-3">
      <Button variant="secondary" className="self-start" onClick={openDialog}>
        <Icon icon={appIcons.add} />
        {t("baskets.generate")}
      </Button>
      {result ? (
        <Banner
          variant={result.created ? "info" : "warning"}
          title={result.created ? undefined : t("baskets.generate_exists")}
        >
          {result.created
            ? t("baskets.generate_created_text", {
                period: wavePeriod(result.wave.starts_at, result.wave.ends_at, locale),
                count: result.wave.counts.total,
              })
            : t("baskets.generate_exists_text")}
        </Banner>
      ) : null}
      <ConfirmAction
        open={open}
        onClose={() => setOpen(false)}
        title={t("baskets.generate_title", { name: basket.name })}
        description={t("baskets.generate_text")}
        confirmLabel={t("baskets.generate_confirm")}
        successMessage={message}
        run={run}
      >
        <DateField
          label={t("baskets.f_end")}
          placeholder={t("baskets.end_by_schedule")}
          hint={t("baskets.generate_end_hint")}
          value={endDate}
          onChange={setEndDate}
          min={today}
          max={addDays(today, COLLECTION_DAYS_MAX - 1)}
        />
      </ConfirmAction>
    </div>
  );
}

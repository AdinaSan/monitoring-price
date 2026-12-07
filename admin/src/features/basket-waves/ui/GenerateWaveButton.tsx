import { appIcons, Banner, Button, Icon } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useGenerateWave } from "@/entities/basket";
import type { Basket, GenerateWaveResult } from "@/shared/api";
import { ConfirmAction } from "@/shared/ui";

function isGenerateResult(value: unknown): value is GenerateWaveResult {
  return typeof value === "object" && value !== null && "created" in value && "wave" in value;
}

/** «Создать волну сейчас» (суперадмин): подтверждение с объяснением идемпотентности; `created = false` — «волна уже есть». */
export function GenerateWaveButton({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  const generate = useGenerateWave(basket.id);
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<GenerateWaveResult | null>(null);

  const run = async () => {
    const created = await generate.mutateAsync();
    setResult(created);
    return created;
  };
  const message = (value: unknown) =>
    isGenerateResult(value) && !value.created
      ? t("baskets.generate_exists")
      : t("baskets.generate_created", { number: isGenerateResult(value) ? value.wave.number : "" });

  return (
    <div className="flex flex-col gap-3">
      <Button variant="secondary" className="self-start" onClick={() => setOpen(true)}>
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
                number: result.wave.number,
                count: result.wave.counts.total,
              })
            : t("baskets.generate_exists_text", { number: result.wave.number })}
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
      />
    </div>
  );
}

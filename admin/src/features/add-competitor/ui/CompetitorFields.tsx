import { ChoiceCheckbox, Field, Input, Segment, type SegmentOption } from "@pm/ui";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { CHAIN_KINDS, type ChainKind } from "@/shared/api";
import type { CompetitorFormValues } from "../model/competitor-form";

/** Сам конкурент: название, вид и для сети — «в филиалах разные цены». */
export function CompetitorFields({ form }: { form: UseFormReturn<CompetitorFormValues> }) {
  const { t } = useTranslation();
  const { control } = form;
  const kind = useWatch({ control, name: "kind" });
  const kinds: SegmentOption<ChainKind>[] = CHAIN_KINDS.map((value) => ({
    value,
    label: t(`locations.kind_${value}`),
  }));
  return (
    <>
      <Field label={t("competitors.f_name")} error={form.formState.errors.name?.message}>
        <Input
          autoComplete="off"
          placeholder={t("competitors.f_name_placeholder")}
          {...form.register("name")}
        />
      </Field>
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("competitors.f_kind")}</span>
        <Controller
          control={control}
          name="kind"
          render={({ field }) => (
            <Segment
              aria-label={t("competitors.f_kind")}
              layout="block"
              options={kinds}
              value={field.value}
              onValueChange={field.onChange}
            />
          )}
        />
      </div>
      {kind === "chain" ? (
        <Controller
          control={control}
          name="prices_differ"
          render={({ field }) => (
            <ChoiceCheckbox
              label={t("competitors.f_prices_differ")}
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
            />
          )}
        />
      ) : null}
    </>
  );
}

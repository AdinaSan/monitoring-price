import { Field, Input } from "@pm/ui";
import type { UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { MoreFields } from "@/shared/ui";
import { SKU_BRAND_MAX, type SkuFormValues } from "../model/sku-schema";

type ExtraField = "ean" | "brand" | "km_number";
const EXTRA_FIELDS: readonly ExtraField[] = ["ean", "brand", "km_number"];

/** Редкие поля товара: штрихкод, бренд и номер категории. */
export function SkuExtraFields({
  form,
}: {
  form: Pick<UseFormReturn<SkuFormValues>, "register" | "formState">;
}) {
  const { t } = useTranslation();
  const { register, formState } = form;
  const { errors, defaultValues } = formState;
  return (
    <MoreFields
      label={t("catalog.more_fields")}
      filled={EXTRA_FIELDS.some((name) => Boolean(defaultValues?.[name]))}
      invalid={EXTRA_FIELDS.some((name) => errors[name] !== undefined)}
    >
      <Field label={t("catalog.f_ean")} hint={t("catalog.f_ean_hint")} error={errors.ean?.message}>
        <Input inputMode="numeric" autoComplete="off" {...register("ean")} />
      </Field>
      <Field label={t("catalog.f_brand")} error={errors.brand?.message}>
        <Input maxLength={SKU_BRAND_MAX} autoComplete="off" {...register("brand")} />
      </Field>
      <Field label={t("catalog.f_km")} error={errors.km_number?.message}>
        <Input inputMode="numeric" autoComplete="off" {...register("km_number")} />
      </Field>
    </MoreFields>
  );
}

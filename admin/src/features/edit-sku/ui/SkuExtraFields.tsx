import {
  appIcons,
  Button,
  cn,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Field,
  Icon,
  Input,
} from "@pm/ui";
import { useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { SKU_BRAND_MAX, type SkuFormValues } from "../model/sku-schema";

type ExtraField = "ean" | "brand" | "km_number";
const EXTRA_FIELDS: readonly ExtraField[] = ["ean", "brand", "km_number"];

/** Редкие поля товара открываются по ссылке; заполненные и с ошибкой видны сразу. */
export function SkuExtraFields({
  form,
}: {
  form: Pick<UseFormReturn<SkuFormValues>, "register" | "formState">;
}) {
  const { t } = useTranslation();
  const { register, formState } = form;
  const { errors, defaultValues } = formState;
  const [opened, setOpened] = useState(EXTRA_FIELDS.some((name) => Boolean(defaultValues?.[name])));
  const open = opened || EXTRA_FIELDS.some((name) => errors[name] !== undefined);
  return (
    <Collapsible open={open} onOpenChange={setOpened} className="flex flex-col gap-4">
      <CollapsibleTrigger asChild>
        <Button variant="ghost" className="self-start px-0">
          <Icon
            icon={appIcons.chevronDown}
            className={cn("transition-transform", open ? "" : "-rotate-90")}
          />
          {t("catalog.more_fields")}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-4">
        <Field
          label={t("catalog.f_ean")}
          hint={t("catalog.f_ean_hint")}
          error={errors.ean?.message}
        >
          <Input inputMode="numeric" autoComplete="off" {...register("ean")} />
        </Field>
        <Field label={t("catalog.f_brand")} error={errors.brand?.message}>
          <Input maxLength={SKU_BRAND_MAX} autoComplete="off" {...register("brand")} />
        </Field>
        <Field label={t("catalog.f_km")} error={errors.km_number?.message}>
          <Input inputMode="numeric" autoComplete="off" {...register("km_number")} />
        </Field>
      </CollapsibleContent>
    </Collapsible>
  );
}

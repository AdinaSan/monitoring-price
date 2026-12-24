import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, Button, Field, Input, ResponsiveDatePicker, toast } from "@pm/ui";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useSaveSkuStorePrice } from "@/entities/sku-pricing";
import { mapFormError, type SkuStorePrice } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { fromLocalDate, toLocalDate } from "@/shared/lib/iso-date";
import { FormDialog } from "@/shared/ui";
import {
  isSkuPriceField,
  skuPriceSchema,
  toSkuPriceRequest,
  toSkuPriceValues,
  type SkuPriceValues,
} from "../model/sku-price-form";

const FORM_ID = "sku-store-price-form";

interface SkuPriceDialogProps {
  ourStoreId: string;
  row: SkuStorePrice;
  onClose: () => void;
}

/** Цена одного SKU в магазине: цена полки, цена без акции и последний день акции. */
export function SkuPriceDialog({ ourStoreId, row, onClose }: SkuPriceDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const save = useSaveSkuStorePrice(ourStoreId);
  const [rootError, setRootError] = useState<string | null>(null);
  const schema = useMemo(() => skuPriceSchema(t), [t]);
  const { register, control, handleSubmit, setError, formState } = useForm<SkuPriceValues>({
    resolver: zodResolver(schema),
    defaultValues: toSkuPriceValues(row),
  });
  const { errors } = formState;
  const submit = handleSubmit(async (values) => {
    setRootError(null);
    try {
      await save.mutateAsync({ skuId: row.sku_id, body: toSkuPriceRequest(values) });
      toast.success(t("sku_pricing.price_saved"));
      onClose();
    } catch (error) {
      const mapped = mapFormError(error, locale, {
        isField: isSkuPriceField,
        invalid: () => t("sku_pricing.invalid_value"),
      });
      for (const [field, message] of Object.entries(mapped.fields)) {
        if (isSkuPriceField(field)) setError(field, { type: "server", message });
      }
      setRootError(mapped.root);
    }
  });

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t(row.price === null ? "sku_pricing.set_price" : "sku_pricing.edit_price")}
      description={`${row.sku_code} · ${row.sku_name}`}
      formId={FORM_ID}
      submitLabel={t("actions.save")}
      pending={save.isPending}
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        {rootError ? <Banner variant="error">{rootError}</Banner> : null}
        <Field
          label={t("locations.f_price")}
          suffix={t("locations.currency")}
          error={errors.price?.message}
        >
          <Input inputMode="numeric" autoComplete="off" {...register("price")} />
        </Field>
        <Field
          label={t("sku_pricing.f_regular")}
          hint={t("sku_pricing.f_regular_hint")}
          suffix={t("locations.currency")}
          error={errors.regular_price?.message}
        >
          <Input inputMode="numeric" autoComplete="off" {...register("regular_price")} />
        </Field>
        <div className="flex flex-col gap-2">
          <span className="text-label text-text-secondary">{t("sku_pricing.f_promo_until")}</span>
          <Controller
            control={control}
            name="promo_until"
            render={({ field }) => (
              <>
                <ResponsiveDatePicker
                  locale={locale}
                  title={t("sku_pricing.f_promo_until")}
                  placeholder={t("sku_pricing.no_promo_date")}
                  value={field.value === "" ? undefined : toLocalDate(field.value)}
                  onChange={(date) => field.onChange(date ? fromLocalDate(date) : "")}
                />
                {field.value === "" ? null : (
                  <Button variant="link" className="self-start" onClick={() => field.onChange("")}>
                    {t("sku_pricing.clear_date")}
                  </Button>
                )}
              </>
            )}
          />
        </div>
      </form>
    </FormDialog>
  );
}

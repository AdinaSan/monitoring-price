import { zodResolver } from "@hookform/resolvers/zod";
import {
  Banner,
  Field,
  Input,
  ResponsiveMultiSelect,
  ResponsiveSelect,
  Textarea,
  type SelectOption,
} from "@pm/ui";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { categoryName, setOptions, useCategories } from "@/entities/catalog";
import { mapFormError, PACK_UNITS, SKU_SETS, type CreateSkuRequest, type Sku } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import {
  EMPTY_SKU_VALUES,
  isSkuField,
  NO_CATEGORY,
  NO_UNIT,
  SKU_BRAND_MAX,
  SKU_NAME_MAX,
  SKU_SPEC_MAX,
  skuSchema,
  skuToValues,
  valuesToRequest,
  type SkuFormValues,
} from "../model/sku-schema";
import { searchKeywords } from "@/shared/lib/search-keywords";

const CATEGORY_PAGE_SIZE = 100;

interface SkuFormProps {
  id: string;
  /** Редактируемый SKU; без него — новый ручной. */
  sku: Sku | null;
  onSubmit: (body: CreateSkuRequest) => Promise<void>;
}

/** Форма SKU: наименование, категория, наборы, фасовка, спецификация «что искать», EAN, бренд, номер КМ. */
export function SkuForm({ id, sku, onSubmit }: SkuFormProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const schema = useMemo(() => skuSchema(t), [t]);
  const [rootError, setRootError] = useState<string | null>(null);
  const categories = useCategories({ archive: "active", page_size: CATEGORY_PAGE_SIZE });
  const { register, control, handleSubmit, setError, formState } = useForm<SkuFormValues>({
    resolver: zodResolver(schema),
    defaultValues: sku ? skuToValues(sku) : EMPTY_SKU_VALUES,
  });
  const { errors } = formState;

  const categoryOptions: SelectOption[] = [
    { value: NO_CATEGORY, label: t("catalog.no_category") },
    ...(categories.data?.items ?? []).map((item) => ({
      value: item.id,
      label: categoryName(item, locale),
      keywords: searchKeywords(item),
    })),
  ];
  const unitOptions: SelectOption[] = [
    { value: NO_UNIT, label: "—" },
    ...PACK_UNITS.map((unit) => ({ value: unit, label: t(`catalog.unit_${unit}`) })),
  ];

  const submit = handleSubmit(async (values) => {
    setRootError(null);
    try {
      await onSubmit(valuesToRequest(values));
    } catch (error) {
      const mapped = mapFormError(error, locale, {
        isField: isSkuField,
        invalid: (field) =>
          field === "sets" ? t("sku_sets.invalid") : t(`catalog.invalid_${field}`),
      });
      for (const [field, message] of Object.entries(mapped.fields)) {
        if (isSkuField(field)) setError(field, { type: "server", message });
      }
      setRootError(mapped.root);
    }
  });

  return (
    <form
      id={id}
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-4"
    >
      {rootError ? <Banner variant="error">{rootError}</Banner> : null}
      <Field label={t("catalog.f_name")} error={errors.name?.message}>
        <Input maxLength={SKU_NAME_MAX} autoComplete="off" {...register("name")} />
      </Field>
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("catalog.f_category")}</span>
        <Controller
          control={control}
          name="category_id"
          render={({ field }) => (
            <ResponsiveSelect
              title={t("catalog.f_category")}
              searchable
              placeholder={t("catalog.no_category")}
              options={categoryOptions}
              value={field.value}
              onValueChange={field.onChange}
              invalid={errors.category_id !== undefined}
            />
          )}
        />
        {errors.category_id ? (
          <span className="text-label text-brand-red">{errors.category_id.message}</span>
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("sku_sets.f_sets")}</span>
        <Controller
          control={control}
          name="sets"
          render={({ field }) => (
            <ResponsiveMultiSelect
              title={t("sku_sets.f_sets")}
              placeholder={t("sku_sets.none")}
              options={setOptions(t)}
              value={field.value}
              onValueChange={field.onChange}
              invalid={errors.sets !== undefined}
              maxChips={SKU_SETS.length}
            />
          )}
        />
        {errors.sets ? (
          <span className="text-label text-brand-red">{errors.sets.message}</span>
        ) : (
          <span className="text-label text-text-secondary">{t("sku_sets.f_sets_hint")}</span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("catalog.f_pack_qty")} error={errors.pack_qty?.message}>
          <Input inputMode="decimal" autoComplete="off" {...register("pack_qty")} />
        </Field>
        <div className="flex flex-col gap-2">
          <span className="text-label text-text-secondary">{t("catalog.f_pack_unit")}</span>
          <Controller
            control={control}
            name="pack_unit"
            render={({ field }) => (
              <ResponsiveSelect
                title={t("catalog.f_pack_unit")}
                placeholder="—"
                options={unitOptions}
                value={field.value}
                onValueChange={field.onChange}
                invalid={errors.pack_unit !== undefined}
              />
            )}
          />
          {errors.pack_unit ? (
            <span className="text-label text-brand-red">{errors.pack_unit.message}</span>
          ) : null}
        </div>
      </div>
      <Field
        label={t("catalog.f_spec")}
        hint={t("catalog.f_spec_hint")}
        error={errors.spec?.message}
      >
        <Textarea maxLength={SKU_SPEC_MAX} rows={3} {...register("spec")} />
      </Field>
      <Field label={t("catalog.f_ean")} hint={t("catalog.f_ean_hint")} error={errors.ean?.message}>
        <Input inputMode="numeric" autoComplete="off" {...register("ean")} />
      </Field>
      <Field label={t("catalog.f_brand")} error={errors.brand?.message}>
        <Input maxLength={SKU_BRAND_MAX} autoComplete="off" {...register("brand")} />
      </Field>
      <Field label={t("catalog.f_km")} error={errors.km_number?.message}>
        <Input inputMode="numeric" autoComplete="off" {...register("km_number")} />
      </Field>
    </form>
  );
}

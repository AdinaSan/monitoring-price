import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, Button, Field, Input, ResponsiveSelect, toast, type SelectOption } from "@pm/ui";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useCreateCategory, useUpdateCategory } from "@/entities/catalog";
import { mapFormError, PRODUCT_GROUPS, type Category, type ProductGroup } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

const NAME_MAX = 120;
const NO_GROUP = "none";
const FIELDS = ["name_ru", "name_uz", "name_en", "sap_code", "product_group"] as const;
type Field_ = (typeof FIELDS)[number];

function isField(value: string): value is Field_ {
  return FIELDS.some((field) => field === value);
}

function groupOf(value: string): ProductGroup | null {
  return PRODUCT_GROUPS.find((group) => group === value) ?? null;
}

interface CategoryFormProps {
  /** `null` — новая категория. */
  category: Category | null;
  onDone: () => void;
}

/** Форма категории: названия RU/UZ/EN, SAP-код, группа PI. */
export function CategoryForm({ category, onDone }: CategoryFormProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const [rootError, setRootError] = useState<string | null>(null);
  const schema = useMemo(
    () =>
      z.object({
        name_ru: z.string().trim().min(1, t("catalog.err_name_required")).max(NAME_MAX),
        name_uz: z.string().trim().max(NAME_MAX),
        name_en: z.string().trim().max(NAME_MAX),
        sap_code: z.string().trim().max(NAME_MAX),
        product_group: z.string(),
      }),
    [t],
  );
  type Values = z.infer<typeof schema>;
  const { register, control, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name_ru: category?.name_ru ?? "",
      name_uz: category?.name_uz ?? "",
      name_en: category?.name_en ?? "",
      sap_code: category?.sap_code ?? "",
      product_group: category?.product_group ?? NO_GROUP,
    },
  });
  const { errors } = formState;
  const pending = create.isPending || update.isPending;
  const groupOptions: SelectOption[] = [
    { value: NO_GROUP, label: "—" },
    ...PRODUCT_GROUPS.map((group) => ({ value: group, label: t(`catalog.group_${group}`) })),
  ];

  const submit = handleSubmit(async (values) => {
    setRootError(null);
    const body = {
      name_ru: values.name_ru,
      name_uz: values.name_uz === "" ? null : values.name_uz,
      name_en: values.name_en === "" ? null : values.name_en,
      sap_code: values.sap_code === "" ? null : values.sap_code,
      product_group: groupOf(values.product_group),
    };
    try {
      if (category) await update.mutateAsync({ id: category.id, body });
      else await create.mutateAsync(body);
      toast.success(t("catalog.category_saved"));
      onDone();
    } catch (error) {
      const mapped = mapFormError(error, locale, {
        isField,
        invalid: (field) => t(`catalog.invalid_${field}`),
        byCode: { CATALOG_CODE_TAKEN: { field: "sap_code", message: t("catalog.sap_taken") } },
      });
      for (const [field, message] of Object.entries(mapped.fields)) {
        if (isField(field)) setError(field, { type: "server", message });
      }
      setRootError(mapped.root);
    }
  });

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
      {rootError ? <Banner variant="error">{rootError}</Banner> : null}
      <Field label={t("catalog.cat_name_ru")} error={errors.name_ru?.message}>
        <Input autoComplete="off" {...register("name_ru")} />
      </Field>
      <Field label={t("catalog.cat_name_uz")} error={errors.name_uz?.message}>
        <Input autoComplete="off" {...register("name_uz")} />
      </Field>
      <Field label={t("catalog.cat_name_en")} error={errors.name_en?.message}>
        <Input autoComplete="off" {...register("name_en")} />
      </Field>
      <Field label={t("catalog.cat_sap")} error={errors.sap_code?.message}>
        <Input autoComplete="off" {...register("sap_code")} />
      </Field>
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("catalog.cat_group")}</span>
        <Controller
          control={control}
          name="product_group"
          render={({ field }) => (
            <ResponsiveSelect
              title={t("catalog.cat_group")}
              placeholder="—"
              options={groupOptions}
              value={field.value}
              onValueChange={field.onChange}
            />
          )}
        />
        <span className="text-label text-text-secondary">{t("catalog.cat_group_hint")}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending}>
          {t("actions.save")}
        </Button>
        <Button variant="secondary" disabled={pending} onClick={onDone}>
          {t("actions.cancel")}
        </Button>
      </div>
    </form>
  );
}

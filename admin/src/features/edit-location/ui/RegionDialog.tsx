import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, Field, Input } from "@pm/ui";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useCreateRegion, useUpdateRegion } from "@/entities/location";
import type { RegionAdmin } from "@/shared/api";
import { FormDialog } from "@/shared/ui";
import { useFormSave } from "./use-form-save";

const FORM_ID = "region-form";
const NAME_MAX = 120;
const CODE_PATTERN = /^[A-Z]{2}-[A-Z0-9]{1,3}$/;
const FIELDS = ["code", "name_ru", "name_uz", "name_en", "sort_order"] as const;

interface RegionDialogProps {
  /** `null` — новый регион. */
  region: RegionAdmin | null;
  onClose: () => void;
}

/** Регион: код ISO 3166-2 (`UZ-TK`), названия RU/UZ/EN и порядок в списках (только суперадмин). */
export function RegionDialog({ region, onClose }: RegionDialogProps) {
  const { t } = useTranslation();
  const create = useCreateRegion();
  const update = useUpdateRegion();
  const schema = useMemo(() => {
    const name = z
      .string()
      .trim()
      .min(1, t("locations.err_required"))
      .max(NAME_MAX, t("locations.err_too_long"));
    return z.object({
      code: z.string().trim().regex(CODE_PATTERN, t("locations.err_region_code")),
      name_ru: name,
      name_uz: name,
      name_en: name,
      sort_order: z.string().trim().regex(/^\d*$/, t("locations.err_number")),
    });
  }, [t]);
  type Values = z.infer<typeof schema>;
  const { register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      code: region?.code ?? "",
      name_ru: region?.name_ru ?? "",
      name_uz: region?.name_uz ?? "",
      name_en: region?.name_en ?? "",
      sort_order: region ? String(region.sort_order) : "",
    },
  });
  const { save, rootError } = useFormSave<Values, (typeof FIELDS)[number]>(
    {
      fields: FIELDS,
      savedKey: "locations.saved",
      byCode: { REGION_CODE_TAKEN: { field: "code", message: t("locations.region_code_taken") } },
    },
    setError,
    onClose,
  );
  const { errors } = formState;
  const pending = create.isPending || update.isPending;

  const submit = handleSubmit((values) => {
    const { sort_order: order, ...rest } = values;
    const body = { ...rest, ...(order === "" ? {} : { sort_order: Number(order) }) };
    return save(() =>
      region ? update.mutateAsync({ id: region.id, body }) : create.mutateAsync(body),
    );
  });

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={region ? t("locations.region_edit") : t("locations.region_create")}
      description={t("locations.region_description")}
      formId={FORM_ID}
      submitLabel={t("actions.save")}
      pending={pending}
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        {rootError ? <Banner variant="error">{rootError}</Banner> : null}
        <Field
          label={t("locations.f_region_code")}
          hint={t("locations.f_region_code_hint")}
          error={errors.code?.message}
        >
          <Input autoComplete="off" autoCapitalize="characters" {...register("code")} />
        </Field>
        <Field label={t("locations.f_name_ru")} error={errors.name_ru?.message}>
          <Input autoComplete="off" {...register("name_ru")} />
        </Field>
        <Field label={t("locations.f_name_uz")} error={errors.name_uz?.message}>
          <Input autoComplete="off" {...register("name_uz")} />
        </Field>
        <Field label={t("locations.f_name_en")} error={errors.name_en?.message}>
          <Input autoComplete="off" {...register("name_en")} />
        </Field>
        <Field label={t("locations.f_sort_order")} error={errors.sort_order?.message}>
          <Input inputMode="numeric" autoComplete="off" {...register("sort_order")} />
        </Field>
      </form>
    </FormDialog>
  );
}

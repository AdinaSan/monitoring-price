import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, Field, Input } from "@pm/ui";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { NONE, RegionCitySelect, useCreateOurStore, useUpdateOurStore } from "@/entities/location";
import type { OurStoreDetail } from "@/shared/api";
import { FormDialog } from "@/shared/ui";
import { useFormSave } from "./use-form-save";

const FORM_ID = "our-store-form";
const NAME_MAX = 120;
const ADDRESS_MAX = 300;
const CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{1,15}$/;
const FIELDS = ["code", "city_id", "name", "address"] as const;

interface OurStoreDialogProps {
  store: OurStoreDetail | null;
  onClose: () => void;
}

/** Наш магазин: код латиницей в верхнем регистре (K097), название, регион → город, адрес. */
export function OurStoreDialog({ store, onClose }: OurStoreDialogProps) {
  const { t } = useTranslation();
  const create = useCreateOurStore();
  const update = useUpdateOurStore();
  const [regionId, setRegionId] = useState(store?.region_id ?? NONE);
  const schema = useMemo(
    () =>
      z.object({
        code: z.string().trim().toUpperCase().regex(CODE_PATTERN, t("locations.err_our_code")),
        city_id: z.string().refine((v) => v !== NONE, t("locations.err_pick_city")),
        name: z
          .string()
          .trim()
          .min(1, t("locations.err_required"))
          .max(NAME_MAX, t("locations.err_too_long")),
        address: z.string().trim().max(ADDRESS_MAX, t("locations.err_too_long")),
      }),
    [t],
  );
  type Values = z.infer<typeof schema>;
  const { register, control, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      code: store?.code ?? "",
      city_id: store?.city_id ?? NONE,
      name: store?.name ?? "",
      address: store?.address ?? "",
    },
  });
  const { save, rootError } = useFormSave<Values, (typeof FIELDS)[number]>(
    {
      fields: FIELDS,
      savedKey: "locations.saved",
      byCode: {
        LOCATION_NAME_TAKEN: { field: "code", message: t("locations.our_code_taken") },
        LOCATION_ARCHIVED: { field: "city_id", message: t("locations.parent_archived") },
      },
    },
    setError,
    onClose,
  );
  const { errors } = formState;

  const submit = handleSubmit((values) => {
    const { address, ...rest } = values;
    const payload = address === "" ? rest : { ...rest, address };
    return save(() =>
      store ? update.mutateAsync({ id: store.id, body: payload }) : create.mutateAsync(payload),
    );
  });

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={store ? t("locations.our_edit") : t("locations.our_create")}
      formId={FORM_ID}
      submitLabel={t("actions.save")}
      pending={create.isPending || update.isPending}
      size="lg"
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        {rootError ? <Banner variant="error">{rootError}</Banner> : null}
        <Field
          label={t("locations.f_our_code")}
          hint={t("locations.f_our_code_hint")}
          error={errors.code?.message}
        >
          <Input autoComplete="off" autoCapitalize="characters" {...register("code")} />
        </Field>
        <Field label={t("locations.f_store_name")} error={errors.name?.message}>
          <Input autoComplete="off" {...register("name")} />
        </Field>
        <Controller
          control={control}
          name="city_id"
          render={({ field }) => (
            <RegionCitySelect
              regionId={regionId}
              cityId={field.value}
              onRegionChange={setRegionId}
              onCityChange={field.onChange}
              cityError={errors.city_id?.message}
            />
          )}
        />
        <Field label={t("locations.f_address")} error={errors.address?.message}>
          <Input autoComplete="off" {...register("address")} />
        </Field>
      </form>
    </FormDialog>
  );
}

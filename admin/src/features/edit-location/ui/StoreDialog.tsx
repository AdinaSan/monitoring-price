import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, Field, Input, ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  NONE,
  RegionCitySelect,
  useChains,
  useCreateStore,
  useUpdateStore,
} from "@/entities/location";
import type { Store } from "@/shared/api";
import { FormDialog } from "@/shared/ui";
import { useFormSave } from "./use-form-save";

const FORM_ID = "store-form";
const NAME_MAX = 120;
const ADDRESS_MAX = 300;
const CHAINS_PAGE_SIZE = 100;
const FIELDS = ["chain_id", "city_id", "name", "address"] as const;

interface StoreDialogProps {
  store: Store | null;
  onClose: () => void;
}

/** Маркет конкурента: сеть или базар, регион → город, название и адрес. Пара с нашим магазином — в карточке маркета. */
export function StoreDialog({ store, onClose }: StoreDialogProps) {
  const { t } = useTranslation();
  const create = useCreateStore();
  const update = useUpdateStore();
  const chains = useChains({ status: "active", page_size: CHAINS_PAGE_SIZE });
  const [regionId, setRegionId] = useState(store?.region_id ?? NONE);
  const schema = useMemo(
    () =>
      z.object({
        chain_id: z.string().refine((v) => v !== NONE, t("locations.err_pick_chain")),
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
      chain_id: store?.chain_id ?? NONE,
      city_id: store?.city_id ?? NONE,
      name: store?.name ?? "",
      address: store?.address ?? "",
    },
  });
  const { save, rootError } = useFormSave<Values, (typeof FIELDS)[number]>(
    {
      fields: FIELDS,
      savedKey: "locations.saved",
      byCode: { LOCATION_ARCHIVED: { field: "city_id", message: t("locations.parent_archived") } },
    },
    setError,
    onClose,
  );
  const { errors } = formState;
  const chainOptions: SelectOption[] = (chains.data?.items ?? []).map((chain) => ({
    value: chain.id,
    label: `${chain.name} · ${t(`locations.kind_${chain.kind}`)}`,
  }));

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
      title={store ? t("locations.store_edit") : t("locations.store_create")}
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
        <div className="flex flex-col gap-2">
          <span className="text-label text-text-secondary">{t("locations.f_chain")}</span>
          <Controller
            control={control}
            name="chain_id"
            render={({ field }) => (
              <ResponsiveSelect
                title={t("locations.f_chain")}
                searchable
                placeholder={t("locations.pick_chain")}
                options={chainOptions}
                value={field.value}
                onValueChange={field.onChange}
                invalid={errors.chain_id !== undefined}
              />
            )}
          />
          {errors.chain_id ? (
            <span className="text-label text-brand-red">{errors.chain_id.message}</span>
          ) : null}
        </div>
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
        <Field label={t("locations.f_store_name")} error={errors.name?.message}>
          <Input autoComplete="off" {...register("name")} />
        </Field>
        <Field label={t("locations.f_address")} error={errors.address?.message}>
          <Input autoComplete="off" {...register("address")} />
        </Field>
      </form>
    </FormDialog>
  );
}

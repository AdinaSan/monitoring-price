import { Button, Field, Input } from "@pm/ui";
import { Controller, useWatch, type Control, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { NONE, RegionCitySelect } from "@/entities/location";
import type { CompetitorFormValues } from "../model/competitor-form";
import type { StoreOutcome } from "../model/store-outcome";
import { OurStoreSelect } from "./OurStoreSelect";

interface StoreFieldsProps {
  form: UseFormReturn<CompetitorFormValues>;
  control: Control<CompetitorFormValues>;
  index: number;
  withOurStore: boolean;
  outcome: StoreOutcome | null;
  /** `null` — единственный маркет убрать нельзя. */
  onRemove: (() => void) | null;
}

/** Один маркет формы: регион → город, название, адрес, магазин для сравнения и подсказка, чем он станет. */
export function StoreFields({
  form,
  control,
  index,
  withOurStore,
  outcome,
  onRemove,
}: StoreFieldsProps) {
  const { t } = useTranslation();
  const number = index + 1;
  const regionId = useWatch({ control, name: `stores.${index}.region_id` });
  const errors = form.formState.errors.stores?.[index];
  return (
    <fieldset className="flex min-w-0 flex-col gap-3 rounded-card border border-border p-4">
      <legend className="sr-only">{t("competitors.store_number", { number })}</legend>
      <Controller
        control={control}
        name={`stores.${index}.city_id`}
        render={({ field }) => (
          <RegionCitySelect
            regionId={regionId}
            cityId={field.value}
            onRegionChange={(next) => {
              form.setValue(`stores.${index}.region_id`, next);
              form.setValue(`stores.${index}.our_store_id`, NONE);
            }}
            onCityChange={field.onChange}
            cityError={errors?.city_id?.message}
          />
        )}
      />
      <Field label={t("competitors.f_store_name")} error={errors?.name?.message}>
        <Input
          autoComplete="off"
          placeholder={t("competitors.f_store_name_placeholder")}
          {...form.register(`stores.${index}.name`)}
        />
      </Field>
      <Field label={t("competitors.f_address")} error={errors?.address?.message}>
        <Input autoComplete="off" {...form.register(`stores.${index}.address`)} />
      </Field>
      {withOurStore ? (
        <Controller
          control={control}
          name={`stores.${index}.our_store_id`}
          render={({ field }) => (
            <OurStoreSelect
              regionId={regionId}
              value={field.value}
              onChange={field.onChange}
              error={errors?.our_store_id?.message}
            />
          )}
        />
      ) : null}
      {outcome ? (
        <p role="status" className="text-label text-text-secondary">
          {t(`competitors.outcome_${outcome}`)}
        </p>
      ) : null}
      {onRemove ? (
        <Button
          type="button"
          variant="link"
          className="self-start"
          aria-label={t("competitors.remove_store_label", { number })}
          onClick={onRemove}
        >
          {t("competitors.remove_store")}
        </Button>
      ) : null}
    </fieldset>
  );
}

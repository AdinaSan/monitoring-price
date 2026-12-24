import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, Field, Input, ResponsiveSelect, Textarea, type SelectOption } from "@pm/ui";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useBasketOwners } from "@/entities/basket";
import {
  mapFormError,
  BASKET_CODE_MAX,
  BASKET_DESCRIPTION_MAX,
  BASKET_NAME_MAX,
  type Basket,
} from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import {
  basketSchema,
  basketToValues,
  isBasketField,
  type BasketFormValues,
} from "../model/basket-schema";
import { BasketStartFields } from "./BasketStartFields";

/** Значение «без ответственного» в списке: `ResponsiveSelect` работает со строками. */
const NO_OWNER = "none";

interface BasketFormProps {
  id: string;
  /** Редактируемая корзина; без неё — создание (код доступен). */
  basket: Basket | null;
  onSubmit: (values: BasketFormValues) => Promise<void>;
}

/** Форма корзины: код, операторы и сроки (при создании), название, описание, ответственный; ошибки сервера раскладываются по полям. */
export function BasketForm({ id, basket, onSubmit }: BasketFormProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const schema = useMemo(() => basketSchema(t, basket === null), [t, basket]);
  const [rootError, setRootError] = useState<string | null>(null);
  const owners = useBasketOwners(true);
  const ownerOptions = useMemo<SelectOption[]>(
    () => [
      { value: NO_OWNER, label: t("baskets.owner_none") },
      ...(owners.data ?? []).map((owner) => ({
        value: owner.id,
        label:
          owner.role === "operator"
            ? owner.full_name
            : `${owner.full_name} · ${t(`roles.${owner.role}`)}`,
      })),
    ],
    [owners.data, t],
  );
  const { register, control, handleSubmit, setError, formState } = useForm<BasketFormValues>({
    resolver: zodResolver(schema),
    defaultValues: basketToValues(basket),
  });
  const { errors } = formState;

  const submit = handleSubmit(async (values) => {
    setRootError(null);
    try {
      await onSubmit(values);
    } catch (error) {
      const mapped = mapFormError(error, locale, {
        isField: isBasketField,
        invalid: () => t("baskets.invalid_field"),
        byCode: { BASKET_CODE_TAKEN: { field: "code", message: t("baskets.code_taken") } },
      });
      for (const [field, message] of Object.entries(mapped.fields)) {
        if (isBasketField(field)) setError(field, { type: "server", message });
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
      {basket === null ? (
        <Field
          label={t("baskets.f_code")}
          hint={t("baskets.f_code_hint")}
          error={errors.code?.message}
        >
          <Input maxLength={BASKET_CODE_MAX} autoComplete="off" {...register("code")} />
        </Field>
      ) : null}
      <Field label={t("baskets.f_name")} error={errors.name?.message}>
        <Input maxLength={BASKET_NAME_MAX} autoComplete="off" {...register("name")} />
      </Field>
      <Field label={t("baskets.f_description")} error={errors.description?.message}>
        <Textarea rows={3} maxLength={BASKET_DESCRIPTION_MAX} {...register("description")} />
      </Field>
      {basket === null ? <BasketStartFields control={control} errors={errors} /> : null}
      <Controller
        control={control}
        name="owner_id"
        render={({ field }) => (
          <Field
            label={t("baskets.f_owner")}
            hint={owners.error ? t("baskets.owner_load_error") : t("baskets.f_owner_hint")}
            error={errors.owner_id?.message}
          >
            <ResponsiveSelect
              title={t("baskets.f_owner")}
              searchable
              placeholder={t("baskets.owner_none")}
              options={ownerOptions}
              value={field.value === "" ? NO_OWNER : field.value}
              onValueChange={(next) => field.onChange(next === NO_OWNER ? "" : next)}
            />
          </Field>
        )}
      />
    </form>
  );
}

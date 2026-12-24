import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, Field, Input, Textarea } from "@pm/ui";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { BasketKindField, BasketOwnerField } from "@/entities/basket";
import { mapFormError, BASKET_DESCRIPTION_MAX, BASKET_NAME_MAX, type Basket } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import {
  basketSchema,
  basketToValues,
  isBasketField,
  type BasketFormValues,
} from "../model/basket-schema";

interface BasketFormProps {
  id: string;
  basket: Basket;
  onSubmit: (values: BasketFormValues) => Promise<void>;
}

/** Правка корзины: название, тип, описание, ответственный; ошибки сервера раскладываются по полям. */
export function BasketForm({ id, basket, onSubmit }: BasketFormProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const schema = useMemo(() => basketSchema(t), [t]);
  const [rootError, setRootError] = useState<string | null>(null);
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
      <Field label={t("baskets.f_name")} error={errors.name?.message}>
        <Input maxLength={BASKET_NAME_MAX} autoComplete="off" {...register("name")} />
      </Field>
      <Controller
        control={control}
        name="kind"
        render={({ field }) => <BasketKindField value={field.value} onChange={field.onChange} />}
      />
      <Field label={t("baskets.f_description")} error={errors.description?.message}>
        <Textarea rows={3} maxLength={BASKET_DESCRIPTION_MAX} {...register("description")} />
      </Field>
      <Controller
        control={control}
        name="owner_id"
        render={({ field }) => (
          <BasketOwnerField
            label={t("baskets.f_owner")}
            value={field.value}
            onChange={field.onChange}
            error={errors.owner_id?.message}
          />
        )}
      />
    </form>
  );
}

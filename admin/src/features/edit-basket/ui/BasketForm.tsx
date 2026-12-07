import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, Field, Input, Textarea } from "@pm/ui";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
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

interface BasketFormProps {
  id: string;
  /** Редактируемая корзина; без неё — создание (код доступен). */
  basket: Basket | null;
  onSubmit: (values: BasketFormValues) => Promise<void>;
}

/** Форма корзины: код (при создании), название, описание; ошибки сервера раскладываются по полям. */
export function BasketForm({ id, basket, onSubmit }: BasketFormProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const schema = useMemo(() => basketSchema(t, basket === null), [t, basket]);
  const [rootError, setRootError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<BasketFormValues>({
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
    </form>
  );
}

import { useId } from "react";
import { Controller, type Control, type FieldErrors } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { WaveDatesFields } from "@/entities/basket";
import { OperatorsPicker } from "@/entities/operator";
import type { BasketFormValues } from "../model/basket-schema";

interface BasketStartFieldsProps {
  control: Control<BasketFormValues>;
  errors: FieldErrors<BasketFormValues>;
}

/** Кто и когда собирает новую корзину: операторы и сроки первой волны. Оба блока можно заполнить позже. */
export function BasketStartFields({ control, errors }: BasketStartFieldsProps) {
  const { t } = useTranslation();
  const operatorsId = useId();
  return (
    <>
      <div className="flex flex-col gap-2">
        <label htmlFor={operatorsId} className="text-label text-text-secondary">
          {t("baskets.f_operators")}
        </label>
        <Controller
          control={control}
          name="operator_ids"
          render={({ field }) => (
            <OperatorsPicker
              id={operatorsId}
              value={field.value}
              onChange={field.onChange}
              invalid={errors.operator_ids !== undefined}
            />
          )}
        />
        {errors.operator_ids ? (
          <span role="alert" className="text-label text-brand-red">
            {errors.operator_ids.message}
          </span>
        ) : (
          <span className="text-label text-text-secondary">{t("baskets.f_operators_hint")}</span>
        )}
      </div>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-body-strong">{t("baskets.schedule_title")}</legend>
        <p className="text-label text-text-secondary">{t("baskets.dates_optional")}</p>
        <Controller
          control={control}
          name="dates"
          render={({ field }) => (
            <WaveDatesFields
              value={field.value}
              onChange={field.onChange}
              errors={{ start: errors.dates?.start?.message, end: errors.dates?.end?.message }}
            />
          )}
        />
      </fieldset>
    </>
  );
}

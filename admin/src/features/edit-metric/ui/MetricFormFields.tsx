import { Field, Input, ResponsiveSelect, type SelectOption } from "@pm/ui";
import { Controller, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { METRIC_FORMATS, METRIC_LEVELS } from "@/shared/api";
import type { MetricFormValues } from "../model/metric-schema";

interface MetricFormFieldsProps {
  register: UseFormRegister<MetricFormValues>;
  control: Control<MetricFormValues>;
  errors: FieldErrors<MetricFormValues>;
  /** Новая метрика: код задаётся один раз. */
  isCreate: boolean;
  /** Уровень стандартной метрики зафиксирован. */
  levelFixed: boolean;
}

/** Код (только при создании), названия на трёх языках, формат, знаки после запятой и уровень. */
export function MetricFormFields({
  register,
  control,
  errors,
  isCreate,
  levelFixed,
}: MetricFormFieldsProps) {
  const { t } = useTranslation();
  const formats: SelectOption<(typeof METRIC_FORMATS)[number]>[] = METRIC_FORMATS.map((value) => ({
    value,
    label: t(`metrics.format_${value}`),
  }));
  const levels: SelectOption<(typeof METRIC_LEVELS)[number]>[] = METRIC_LEVELS.map((value) => ({
    value,
    label: t(`metrics.level_${value}`),
    meta: t(`metrics.level_${value}_hint`),
  }));
  return (
    <>
      {isCreate ? (
        <Field
          label={t("metrics.f_code")}
          hint={t("metrics.f_code_hint")}
          error={errors.code?.message}
        >
          <Input autoComplete="off" autoCapitalize="none" {...register("code")} />
        </Field>
      ) : null}
      <Field label={t("metrics.f_name_ru")} error={errors.name_ru?.message}>
        <Input autoComplete="off" {...register("name_ru")} />
      </Field>
      <Field label={t("metrics.f_name_uz")} error={errors.name_uz?.message}>
        <Input autoComplete="off" {...register("name_uz")} />
      </Field>
      <Field label={t("metrics.f_name_en")} error={errors.name_en?.message}>
        <Input autoComplete="off" {...register("name_en")} />
      </Field>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Controller
          control={control}
          name="format"
          render={({ field }) => (
            <Field label={t("metrics.f_format")} error={errors.format?.message}>
              <ResponsiveSelect
                title={t("metrics.f_format")}
                placeholder={t("metrics.f_format")}
                options={formats}
                value={field.value}
                onValueChange={field.onChange}
              />
            </Field>
          )}
        />
        <Field
          label={t("metrics.f_decimals")}
          hint={t("metrics.f_decimals_hint")}
          error={errors.decimals?.message}
        >
          <Input inputMode="numeric" autoComplete="off" {...register("decimals")} />
        </Field>
      </div>
      <Controller
        control={control}
        name="level"
        render={({ field }) => (
          <Field
            label={t("metrics.f_level")}
            hint={levelFixed ? t("metrics.f_level_fixed") : t("metrics.f_level_hint")}
            error={errors.level?.message}
          >
            <ResponsiveSelect
              title={t("metrics.f_level")}
              placeholder={t("metrics.f_level")}
              options={levels}
              value={field.value}
              onValueChange={field.onChange}
              disabled={levelFixed}
            />
          </Field>
        )}
      />
    </>
  );
}

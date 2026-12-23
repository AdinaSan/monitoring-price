import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, Field, Input, Skeleton } from "@pm/ui";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { RegionsPicker, useRegions } from "@/entities/region";
import { useSession } from "@/entities/session";
import { FULL_NAME_MAX_LENGTH, type CreateOperatorRequest } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { QueryErrorState } from "@/shared/ui";
import { isOperatorField, mapOperatorError } from "../model/operator-errors";
import {
  operatorFormBody,
  operatorFormSchema,
  type OperatorFormValues,
} from "../model/operator-form";
import { maskPhone, PHONE_PREFIX } from "../model/phone";

interface OperatorFormProps {
  /** Id формы: кнопка отправки лежит в подвале окна и отправляет форму через `form`. */
  id: string;
  defaultValues: OperatorFormValues;
  /** Отправка: форма сама разложит ошибку сервера по полям через `onError`. */
  onSubmit: (body: Required<CreateOperatorRequest>, onError: (error: unknown) => void) => void;
}

/**
 * Поля оператора (создание и изменение): ФИО, телефон с маской `+998`, один или несколько регионов
 * либо «Все регионы» (только у того, кто сам видит все). Ошибки сервера подсвечивают поля или идут плашкой.
 */
export function OperatorForm({ id, defaultValues, onSubmit }: OperatorFormProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const me = useSession();
  const regions = useRegions();
  const schema = useMemo(() => operatorFormSchema(t), [t]);
  const [rootError, setRootError] = useState<string | null>(null);
  const { register, control, handleSubmit, setError, setValue, formState } =
    useForm<OperatorFormValues>({ resolver: zodResolver(schema), defaultValues });
  const { errors, isSubmitted: shouldValidate } = formState;
  const regionIds = useWatch({ control, name: "region_ids" });
  const allRegions = useWatch({ control, name: "all_regions" });

  const submit = handleSubmit((values) => {
    setRootError(null);
    onSubmit(operatorFormBody(values), (error) => {
      const mapped = mapOperatorError(error, t, locale);
      for (const [field, message] of Object.entries(mapped.fields)) {
        if (isOperatorField(field)) setError(field, { type: "server", message });
      }
      setRootError(mapped.root);
    });
  });

  let regionsBody;
  if (regions.isPending) regionsBody = <Skeleton className="h-11" />;
  else if (regions.error) {
    regionsBody = <QueryErrorState error={regions.error} onRetry={() => void regions.refetch()} />;
  } else {
    regionsBody = (
      <RegionsPicker
        regions={regions.data}
        value={regionIds}
        onChange={(ids) => setValue("region_ids", ids, { shouldValidate })}
        allRegions={allRegions}
        onAllRegionsChange={(next) => setValue("all_regions", next, { shouldValidate })}
        canChooseAll={me.role === "super" || me.all_regions}
        invalid={errors.region_ids !== undefined}
      />
    );
  }

  return (
    <form
      id={id}
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-4"
    >
      {rootError ? <Banner variant="error">{rootError}</Banner> : null}
      <Field label={t("operators.full_name")} error={errors.full_name?.message}>
        <Input autoComplete="off" maxLength={FULL_NAME_MAX_LENGTH} {...register("full_name")} />
      </Field>
      <Controller
        control={control}
        name="phone"
        render={({ field }) => (
          <Field
            label={t("operators.phone")}
            hint={t("operators.phone_hint")}
            error={errors.phone?.message}
          >
            <Input
              type="tel"
              inputMode="tel"
              autoComplete="off"
              placeholder={`${PHONE_PREFIX} 90 123 45 67`}
              name={field.name}
              ref={field.ref}
              onBlur={field.onBlur}
              value={field.value}
              onChange={(event) => field.onChange(maskPhone(event.target.value))}
            />
          </Field>
        )}
      />
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("staff.regions_label")}</span>
        {regionsBody}
        {errors.region_ids?.message ? (
          <p role="alert" className="text-label text-brand-red">
            {errors.region_ids.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}

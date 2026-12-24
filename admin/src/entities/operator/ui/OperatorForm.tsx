import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, Button, Field, Input, Skeleton } from "@pm/ui";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { RegionsPicker, useRegions } from "@/entities/region";
import { useSession } from "@/entities/session";
import { FULL_NAME_MAX_LENGTH } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { QueryErrorState } from "@/shared/ui";
import { isOperatorField, mapOperatorError } from "../model/operator-errors";
import {
  operatorFormBody,
  operatorFormSchema,
  type OperatorFormBody,
  type OperatorFormValues,
} from "../model/operator-form";
import { maskPhone, PHONE_PREFIX } from "../model/phone";

type SubmitOperator = (body: OperatorFormBody, onError: (error: unknown) => void) => void;

interface OperatorFormProps {
  /** Id формы: кнопка отправки лежит в подвале окна и отправляет форму через `form`. */
  id: string;
  defaultValues: OperatorFormValues;
  /** Отправка: форма сама разложит ошибку сервера по полям через `onError`. */
  onSubmit: SubmitOperator;
  /** Номер у оператора из архива: вернуть его с данными формы. Нет обработчика — только ошибка поля. */
  onRestore?: SubmitOperator;
}

/**
 * Поля оператора (создание и изменение): ФИО, телефон с маской `+998`, один или несколько регионов
 * либо «Все регионы» (только у того, кто сам видит все). Ошибки сервера подсвечивают поля или идут плашкой.
 */
export function OperatorForm({ id, defaultValues, onSubmit, onRestore }: OperatorFormProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const me = useSession();
  const regions = useRegions();
  const schema = useMemo(() => operatorFormSchema(t), [t]);
  const [rootError, setRootError] = useState<string | null>(null);
  const [archivedName, setArchivedName] = useState<string | null>(null);
  const { register, control, handleSubmit, setError, setValue, formState } =
    useForm<OperatorFormValues>({ resolver: zodResolver(schema), defaultValues });
  const { errors, isSubmitted: shouldValidate } = formState;
  const regionIds = useWatch({ control, name: "region_ids" });
  const allRegions = useWatch({ control, name: "all_regions" });

  const submitWith = (send: SubmitOperator) =>
    handleSubmit((values) => {
      setRootError(null);
      setArchivedName(null);
      send(operatorFormBody(values), showError);
    });
  const showError = (error: unknown) => {
    const mapped = mapOperatorError(error, t, locale);
    if (mapped.archivedName !== null && onRestore) {
      setArchivedName(mapped.archivedName);
      return;
    }
    for (const [field, message] of Object.entries(mapped.fields)) {
      if (isOperatorField(field)) setError(field, { type: "server", message });
    }
    setRootError(mapped.root);
  };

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
      onSubmit={(event) => void submitWith(onSubmit)(event)}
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
              onChange={(event) => {
                setArchivedName(null);
                field.onChange(maskPhone(event.target.value));
              }}
            />
          </Field>
        )}
      />
      {archivedName !== null && onRestore ? (
        <Banner
          variant="info"
          title={t("operators.archived_title", { name: archivedName })}
          action={
            <Button variant="link" onClick={() => void submitWith(onRestore)()}>
              {t("operators.action_restore")}
            </Button>
          }
        >
          {t("operators.archived_text")}
        </Banner>
      ) : null}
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

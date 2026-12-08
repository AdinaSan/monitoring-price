import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, Field, Input, ResponsiveSelect, type SelectOption } from "@pm/ui";
import type { UseMutationResult } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
  isOperatorField,
  mapOperatorError,
  maskPhone,
  PHONE_PREFIX,
  toE164,
} from "@/entities/operator";
import { regionSelectOption, useRegion, useRegions } from "@/entities/region";
import {
  FULL_NAME_MAX_LENGTH,
  type CreateOperatorRequest,
  type OperatorWithInvitation,
} from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { createOperatorSchema, type CreateOperatorValues } from "../model/create-operator-schema";

interface CreateOperatorFormProps {
  /** Id формы: кнопка «Создать» лежит в подвале окна и отправляет форму через `form`. */
  id: string;
  mutation: UseMutationResult<OperatorWithInvitation, Error, CreateOperatorRequest>;
  onCreated: (issued: OperatorWithInvitation) => void;
}

/**
 * Форма нового оператора: ФИО, телефон с маской `+998` и регион из доступных. Регион по умолчанию —
 * выбранный в шапке. Ошибки сервера: `OPERATOR_PHONE_TAKEN` подсвечивает телефон, остальные идут плашкой.
 */
export function CreateOperatorForm({ id, mutation, onCreated }: CreateOperatorFormProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const regions = useRegions();
  const { regionId } = useRegion();
  const schema = useMemo(() => createOperatorSchema(t), [t]);
  const [rootError, setRootError] = useState<string | null>(null);
  const { register, control, handleSubmit, setError, formState } = useForm<CreateOperatorValues>({
    resolver: zodResolver(schema),
    defaultValues: { full_name: "", phone: "", region_id: regionId ?? "" },
  });
  const { errors } = formState;

  const options: SelectOption[] = (regions.data ?? []).map((region) =>
    regionSelectOption(region, locale),
  );

  const submit = handleSubmit((values) => {
    setRootError(null);
    mutation.mutate(
      {
        full_name: values.full_name.trim(),
        phone: toE164(values.phone),
        region_id: values.region_id,
      },
      {
        onSuccess: onCreated,
        onError: (error) => {
          const mapped = mapOperatorError(error, t, locale);
          for (const [field, message] of Object.entries(mapped.fields)) {
            if (isOperatorField(field)) setError(field, { type: "server", message });
          }
          setRootError(mapped.root);
        },
      },
    );
  });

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
      <Controller
        control={control}
        name="region_id"
        render={({ field }) => (
          <Field label={t("operators.region")} error={errors.region_id?.message}>
            <ResponsiveSelect
              title={t("operators.region")}
              searchable
              placeholder={t("operators.region_placeholder")}
              options={options}
              value={field.value === "" ? undefined : field.value}
              onValueChange={field.onChange}
              invalid={errors.region_id !== undefined}
            />
          </Field>
        )}
      />
    </form>
  );
}

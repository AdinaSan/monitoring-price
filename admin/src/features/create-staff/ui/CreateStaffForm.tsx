import { zodResolver } from "@hookform/resolvers/zod";
import { Banner, Field, Input, Segment, toast } from "@pm/ui";
import type { UseMutationResult } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { isStaffField, mapStaffError, RoleRegionFields } from "@/entities/office-user";
import type { CreateOfficeUserRequest, OfficeUser } from "@/shared/api";
import { LOCALE_NAMES } from "@/shared/config/locales";
import { useLocale } from "@/shared/i18n";
import { PasswordField } from "@/shared/ui";
import { createStaffSchema, type CreateStaffValues } from "../model/create-staff-schema";

interface CreateStaffFormProps {
  /** Id формы: кнопка «Создать» лежит в подвале окна и отправляет форму через `form`. */
  id: string;
  mutation: UseMutationResult<OfficeUser, Error, CreateOfficeUserRequest>;
  onCreated: () => void;
}

const DEFAULT_VALUES: CreateStaffValues = {
  login: "",
  full_name: "",
  email: "",
  role: "manager",
  region_ids: [],
  language: "ru",
  password: "",
};

/**
 * Форма нового сотрудника офиса: логин, ФИО, почта, роль, регионы, язык, начальный пароль.
 * Ошибки сервера (`USER_ALREADY_EXISTS`, `PASSWORD_POLICY_VIOLATION`, 422, 403) подсвечивают поля или идут плашкой.
 */
export function CreateStaffForm({ id, mutation, onCreated }: CreateStaffFormProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const schema = useMemo(() => createStaffSchema(t), [t]);
  const [rootError, setRootError] = useState<string | null>(null);
  const { register, control, handleSubmit, setError, setValue, formState } =
    useForm<CreateStaffValues>({ resolver: zodResolver(schema), defaultValues: DEFAULT_VALUES });
  const { errors } = formState;
  const role = useWatch({ control, name: "role" });
  const regionIds = useWatch({ control, name: "region_ids" });

  const submit = handleSubmit((values) => {
    setRootError(null);
    const body: CreateOfficeUserRequest = {
      ...values,
      region_ids: values.role === "super" ? [] : values.region_ids,
    };
    mutation.mutate(body, {
      onSuccess: (created) => {
        toast.success(t("staff.created", { name: created.full_name }));
        onCreated();
      },
      onError: (error) => {
        const mapped = mapStaffError(error, t, locale);
        for (const [field, message] of Object.entries(mapped.fields)) {
          if (isStaffField(field)) setError(field, { type: "server", message });
        }
        setRootError(mapped.root);
      },
    });
  });

  return (
    <form
      id={id}
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-4"
    >
      {rootError ? <Banner variant="error">{rootError}</Banner> : null}
      <Field label={t("common.login")} error={errors.login?.message}>
        <Input autoComplete="off" autoCapitalize="none" spellCheck={false} {...register("login")} />
      </Field>
      <Field label={t("staff.full_name")} error={errors.full_name?.message}>
        <Input autoComplete="off" {...register("full_name")} />
      </Field>
      <Field label={t("staff.email")} error={errors.email?.message}>
        <Input type="email" autoComplete="off" autoCapitalize="none" {...register("email")} />
      </Field>
      <RoleRegionFields
        role={role}
        regionIds={regionIds}
        onRoleChange={(next) => setValue("role", next, { shouldValidate: formState.isSubmitted })}
        onRegionsChange={(ids) =>
          setValue("region_ids", ids, { shouldValidate: formState.isSubmitted })
        }
        regionsError={errors.region_ids?.message}
      />
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("staff.language")}</span>
        <Controller
          control={control}
          name="language"
          render={({ field }) => (
            <Segment
              aria-label={t("staff.language")}
              layout="block"
              options={LOCALE_NAMES}
              value={field.value}
              onValueChange={field.onChange}
            />
          )}
        />
      </div>
      <PasswordField
        label={t("staff.initial_password")}
        error={errors.password?.message}
        autoComplete="new-password"
        {...register("password")}
      />
      <p className="text-label text-text-secondary">{t("staff.password_hint")}</p>
    </form>
  );
}

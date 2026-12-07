import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Checkbox, Field, Input, Label } from "@pm/ui";
import { useEffect, useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useLogin } from "@/entities/session";
import type { AccessDeniedDetails, Me } from "@/shared/api";
import { PasswordField } from "@/shared/ui";
import { classifyLoginError } from "../model/login-failure";
import { createLoginFormSchema, type LoginFormValues } from "../model/login-schema";
import { formatCountdown, useCountdown } from "../model/use-countdown";
import { LoginFailureBanner } from "./LoginFailureBanner";

interface LoginFormProps {
  onSuccess: (me: Me) => void;
  onDenied: (details: AccessDeniedDetails, login: string) => void;
}

/** Форма входа: логин, пароль, «Запомнить меня». Исход по коду ответа: успех, неверные данные, блокировка, нет доступа. */
export function LoginForm({ onSuccess, onDenied }: LoginFormProps) {
  const { t } = useTranslation();
  const schema = useMemo(() => createLoginFormSchema(t), [t]);
  const { register, control, handleSubmit, setFocus, resetField, formState } =
    useForm<LoginFormValues>({
      resolver: zodResolver(schema),
      defaultValues: { login: "", password: "", remember: true },
    });
  const login = useLogin();

  const failure = classifyLoginError(login.error);
  const lockedUntil = failure?.kind === "locked" ? failure.lockedUntil : null;
  const secondsLeft = useCountdown(lockedUntil);
  const isLocked = lockedUntil !== null && secondsLeft > 0;
  const { reset: resetMutation } = login;

  useEffect(() => {
    if (lockedUntil && secondsLeft === 0) resetMutation();
  }, [lockedUntil, secondsLeft, resetMutation]);

  const submit = handleSubmit((values) => {
    login.mutate(values, {
      onSuccess,
      onError: (error) => {
        const next = classifyLoginError(error);
        if (next?.kind === "denied") onDenied(next.details, values.login);
        if (next?.kind === "invalid") {
          resetField("password");
          setFocus("password");
        }
      },
    });
  });

  const visibleFailure = failure && failure.kind !== "denied" ? failure : null;

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-4">
      {visibleFailure ? (
        <LoginFailureBanner failure={visibleFailure} secondsLeft={secondsLeft} />
      ) : null}
      <Field label={t("common.login")} error={formState.errors.login?.message}>
        <Input
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          {...register("login")}
        />
      </Field>
      <PasswordField
        label={t("login.password")}
        error={formState.errors.password?.message}
        {...register("password")}
      />
      <Controller
        control={control}
        name="remember"
        render={({ field }) => (
          <Label className="flex min-h-tap cursor-pointer items-center gap-3 text-body">
            <Checkbox
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
            />
            {t("login.remember")}
          </Label>
        )}
      />
      <Button type="submit" block size="lg" loading={login.isPending} disabled={isLocked}>
        {isLocked
          ? t("login.locked_button", { time: formatCountdown(secondsLeft) })
          : t("login.submit")}
      </Button>
    </form>
  );
}

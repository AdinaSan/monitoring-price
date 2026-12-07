import type { TFunction } from "i18next";
import { z } from "zod";
import {
  LOGIN_MAX_LENGTH,
  LOGIN_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "@/shared/api";

/** Схема формы входа; тексты ошибок — из i18n на текущем языке. Границы совпадают с контрактом. */
export function createLoginFormSchema(t: TFunction) {
  return z.object({
    login: z
      .string()
      .trim()
      .min(1, t("login.login_required"))
      .min(LOGIN_MIN_LENGTH, t("login.login_min", { count: LOGIN_MIN_LENGTH }))
      .max(LOGIN_MAX_LENGTH, t("login.login_max", { count: LOGIN_MAX_LENGTH })),
    password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, t("login.password_required"))
      .max(PASSWORD_MAX_LENGTH, t("login.password_max", { count: PASSWORD_MAX_LENGTH })),
    remember: z.boolean(),
  });
}

export type LoginFormValues = z.infer<ReturnType<typeof createLoginFormSchema>>;

import type { TFunction } from "i18next";
import { z } from "zod";
import {
  ADMIN_ROLES,
  EMAIL_MAX_LENGTH,
  FULL_NAME_MAX_LENGTH,
  LOGIN_MAX_LENGTH,
  LOGIN_MIN_LENGTH,
  LOGIN_PATTERN,
  PASSWORD_MAX_LENGTH,
} from "@/shared/api";

/**
 * Схема формы «Новый сотрудник». Границы полей — из контракта API; длину пароля и его правила (политика Q-32)
 * проверяет сервер, ответ `PASSWORD_POLICY_VIOLATION` показывается у поля.
 */
export function createStaffSchema(t: TFunction) {
  return z
    .object({
      login: z
        .string()
        .trim()
        .min(LOGIN_MIN_LENGTH, t("staff.login_min", { count: LOGIN_MIN_LENGTH }))
        .max(LOGIN_MAX_LENGTH, t("staff.login_max", { count: LOGIN_MAX_LENGTH }))
        .regex(LOGIN_PATTERN, t("staff.login_format")),
      full_name: z
        .string()
        .trim()
        .min(1, t("staff.full_name_required"))
        .max(FULL_NAME_MAX_LENGTH, t("staff.full_name_max", { count: FULL_NAME_MAX_LENGTH })),
      email: z
        .string()
        .trim()
        .min(1, t("staff.email_required"))
        .max(EMAIL_MAX_LENGTH, t("staff.email_invalid"))
        .pipe(z.email(t("staff.email_invalid"))),
      role: z.enum(ADMIN_ROLES),
      region_ids: z.array(z.string()),
      all_regions: z.boolean(),
      language: z.enum(["ru", "uz", "en"]),
      password: z
        .string()
        .min(1, t("staff.password_required"))
        .max(PASSWORD_MAX_LENGTH, t("staff.password_max", { count: PASSWORD_MAX_LENGTH })),
    })
    .superRefine((value, context) => {
      if (value.role !== "super" && !value.all_regions && value.region_ids.length === 0) {
        context.addIssue({
          code: "custom",
          path: ["region_ids"],
          message: t("staff.regions_required"),
        });
      }
    });
}

export type CreateStaffValues = z.infer<ReturnType<typeof createStaffSchema>>;

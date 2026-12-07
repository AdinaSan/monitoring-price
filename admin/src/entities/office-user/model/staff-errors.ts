import { ERROR_CODES, isApiError } from "@pm/api-client";
import type { Locale } from "@pm/i18n";
import type { TFunction } from "i18next";
import {
  describeError,
  passwordPolicyDetailsSchema,
  userExistsDetailsSchema,
  validationDetailsSchema,
} from "@/shared/api";

/** Поля форм сотрудника, к которым сервер привязывает ошибки. */
export const STAFF_FIELDS = [
  "login",
  "full_name",
  "email",
  "role",
  "region_ids",
  "password",
] as const;
export type StaffField = (typeof STAFF_FIELDS)[number];

export function isStaffField(value: string): value is StaffField {
  return STAFF_FIELDS.some((field) => field === value);
}

export interface MappedStaffError {
  /** Ошибки, которые подсвечивают конкретные поля. */
  fields: Partial<Record<StaffField, string>>;
  /** Общая ошибка над формой (403, 409 `LAST_SUPERADMIN`, сеть); `null` — всё разобрано по полям. */
  root: string | null;
}

/**
 * Приводит ответ сервера к ошибкам формы по коду (а не по тексту и не только по статусу):
 * `USER_ALREADY_EXISTS` → поле `login`/`email`; `PASSWORD_POLICY_VIOLATION` → поле пароля с перечнем нарушений;
 * `VALIDATION_FAILED` → поля из `details.fields`; остальное (`FORBIDDEN`, `LAST_SUPERADMIN`, …) — сообщение сервера.
 */
export function mapStaffError(error: unknown, t: TFunction, locale: Locale): MappedStaffError {
  const fallback: MappedStaffError = { fields: {}, root: describeError(error, locale) };
  if (!isApiError(error)) return fallback;

  switch (error.code) {
    case ERROR_CODES.USER_ALREADY_EXISTS: {
      const details = userExistsDetailsSchema.safeParse(error.details);
      if (!details.success) return fallback;
      return {
        fields: { [details.data.field]: t(`staff.taken_${details.data.field}`) },
        root: null,
      };
    }
    case ERROR_CODES.PASSWORD_POLICY_VIOLATION: {
      const details = passwordPolicyDetailsSchema.safeParse(error.details);
      if (!details.success) return fallback;
      const text = details.data.violations
        .map((violation) =>
          t(`password_policy.${violation}`, {
            min: details.data.min_length,
            max: details.data.max_length,
          }),
        )
        .join(" ");
      return { fields: { password: text }, root: null };
    }
    case ERROR_CODES.VALIDATION_FAILED: {
      const details = validationDetailsSchema.safeParse(error.details);
      if (!details.success) return fallback;
      const fields: MappedStaffError["fields"] = {};
      let unmatched = false;
      for (const issue of details.data.fields) {
        if (isStaffField(issue.path)) fields[issue.path] = t(`staff.invalid_${issue.path}`);
        else unmatched = true;
      }
      return { fields, root: unmatched || Object.keys(fields).length === 0 ? fallback.root : null };
    }
    default:
      return fallback;
  }
}

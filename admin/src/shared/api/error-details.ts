import { z } from "zod";

/**
 * Разбор `details` ошибок API. На границе `details` — произвольный объект, поэтому форму каждого кода
 * проверяем zod-схемой, а не приводим типы.
 */

/** 401 `AUTH_INVALID_CREDENTIALS`: сколько попыток осталось до блокировки. */
export const invalidCredentialsDetailsSchema = z.object({ attempts_left: z.number().int() });

/** 429 `AUTH_LOCKED`: когда снимется блокировка (ISO 8601 со смещением). */
export const lockedDetailsSchema = z.object({
  locked_until: z.iso.datetime({ offset: true }),
  retry_after_seconds: z.number().int().nonnegative(),
});

export const DENIED_REASONS = ["disabled", "no_role"] as const;

const contactSchema = z.object({
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
});

/** 403 `AUTH_ACCESS_DENIED`: причина и контакт суперадмина. */
export const accessDeniedDetailsSchema = z.object({
  reason: z.enum(DENIED_REASONS),
  contact: contactSchema,
});
export type AccessDeniedDetails = z.infer<typeof accessDeniedDetailsSchema>;

/** 409 `USER_ALREADY_EXISTS`: какое поле занято. */
export const userExistsDetailsSchema = z.object({ field: z.enum(["login", "email"]) });

export const PASSWORD_VIOLATIONS = ["too_short", "too_long", "same_as_login"] as const;
export type PasswordViolation = (typeof PASSWORD_VIOLATIONS)[number];

/** 422 `PASSWORD_POLICY_VIOLATION`: нарушенные правила и границы длины. */
export const passwordPolicyDetailsSchema = z.object({
  violations: z.array(z.enum(PASSWORD_VIOLATIONS)),
  min_length: z.number().int().optional(),
  max_length: z.number().int().optional(),
});
export type PasswordPolicyDetails = z.infer<typeof passwordPolicyDetailsSchema>;

/** 409 `OPERATOR_PHONE_TAKEN`: у кого номер. `reason` нет при гонке, `operator` — только для видимых операторов. */
export const phoneTakenDetailsSchema = z.object({
  reason: z.enum(["archived_operator", "operator", "other_region", "staff"]).optional(),
  operator: z.object({ id: z.string(), full_name: z.string() }).optional(),
});

/** 422 `VALIDATION_FAILED`: ошибки по полям (`path` — через точку). */
export const validationDetailsSchema = z.object({
  fields: z.array(z.object({ path: z.string(), code: z.string(), message: z.string() })),
});

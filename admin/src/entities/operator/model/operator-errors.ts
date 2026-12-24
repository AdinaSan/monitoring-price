import { ERROR_CODES, isApiError } from "@pm/api-client";
import type { Locale } from "@pm/i18n";
import type { TFunction } from "i18next";
import { describeError, phoneTakenDetailsSchema, validationDetailsSchema } from "@/shared/api";

/** Поля формы оператора, к которым сервер привязывает ошибки. */
export const OPERATOR_FIELDS = ["full_name", "phone", "region_ids"] as const;
export type OperatorField = (typeof OPERATOR_FIELDS)[number];

export function isOperatorField(value: string): value is OperatorField {
  return OPERATOR_FIELDS.some((field) => field === value);
}

export interface MappedOperatorError {
  /** Ошибки, подсвечивающие поля формы. */
  fields: Partial<Record<OperatorField, string>>;
  /** Общая ошибка над формой или в окне подтверждения; `null` — всё разобрано по полям. */
  root: string | null;
  /** Номер у оператора из архива: его имя — форма добавления предложит вернуть. */
  archivedName: string | null;
}

/** Номер занят: у кого он и что делать. Без подробностей (гонка) — общий текст. */
function phoneTakenError(details: unknown, t: TFunction): MappedOperatorError {
  const parsed = phoneTakenDetailsSchema.safeParse(details);
  const reason = parsed.data?.reason;
  const name = parsed.data?.operator?.full_name;
  const result = (phone: string, archivedName: string | null = null): MappedOperatorError => ({
    fields: { phone },
    root: null,
    archivedName,
  });
  if (reason === "archived_operator" && name !== undefined) {
    return result(t("operators.err_phone_archived", { name }), name);
  }
  if (reason === "operator" && name !== undefined) {
    return result(t("operators.err_phone_operator", { name }));
  }
  if (reason === "other_region") return result(t("operators.err_phone_other_region"));
  if (reason === "staff") return result(t("operators.err_phone_staff"));
  return result(t("operators.err_phone_taken"));
}

/**
 * Ошибка сервера → текст интерфейса по коду, а не по статусу:
 * `OPERATOR_PHONE_TAKEN` → поле телефона и, если оператор в архиве, его имя; `INVITATION_ALREADY_ACTIVE`, `OPERATOR_STATE_CONFLICT`,
 * `SERVICE_UNAVAILABLE` (бот не настроен) → понятная общая ошибка; `VALIDATION_FAILED` → поля;
 * остальное (403, сеть) — сообщение сервера на языке интерфейса.
 */
export function mapOperatorError(
  error: unknown,
  t: TFunction,
  locale: Locale,
): MappedOperatorError {
  const withRoot = (root: string | null): MappedOperatorError => ({
    fields: {},
    root,
    archivedName: null,
  });
  const fallback = withRoot(describeError(error, locale));
  if (!isApiError(error)) return fallback;
  switch (error.code) {
    case ERROR_CODES.OPERATOR_PHONE_TAKEN:
      return phoneTakenError(error.details, t);
    case ERROR_CODES.INVITATION_ALREADY_ACTIVE:
      return withRoot(t("operators.err_invitation_active"));
    case ERROR_CODES.OPERATOR_STATE_CONFLICT:
      return withRoot(t("operators.err_state_conflict"));
    case ERROR_CODES.SERVICE_UNAVAILABLE:
      return withRoot(t("operators.err_bot_unavailable"));
    case ERROR_CODES.VALIDATION_FAILED: {
      const details = validationDetailsSchema.safeParse(error.details);
      if (!details.success) return fallback;
      const fields: MappedOperatorError["fields"] = {};
      let unmatched = false;
      for (const issue of details.data.fields) {
        if (isOperatorField(issue.path)) fields[issue.path] = t(`operators.invalid_${issue.path}`);
        else unmatched = true;
      }
      return {
        ...withRoot(unmatched || Object.keys(fields).length === 0 ? fallback.root : null),
        fields,
      };
    }
    default:
      return fallback;
  }
}

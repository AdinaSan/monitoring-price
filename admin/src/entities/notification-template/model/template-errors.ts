import { isApiError } from "@pm/api-client";
import type { Locale } from "@pm/i18n";
import type { TFunction } from "i18next";
import { describeError, validationDetailsSchema } from "@/shared/api";

/** Поля формы шаблона; `path` сервера `body.uz` ↔ поле `body_uz`. */
export const TEMPLATE_FIELD_GROUPS = ["subject", "body", "button"] as const;
export type TemplateFieldGroup = (typeof TEMPLATE_FIELD_GROUPS)[number];
export const TEMPLATE_LANGUAGES = ["ru", "uz", "en"] as const;
export type TemplateLanguage = (typeof TEMPLATE_LANGUAGES)[number];
export type TemplateField = `${TemplateFieldGroup}_${TemplateLanguage}`;

export const TEMPLATE_FIELDS: readonly TemplateField[] = TEMPLATE_FIELD_GROUPS.flatMap((group) =>
  TEMPLATE_LANGUAGES.map((language): TemplateField => `${group}_${language}`),
);

export function isTemplateField(value: string): value is TemplateField {
  return TEMPLATE_FIELDS.some((field) => field === value);
}

/** `body.uz` → `body_uz`; пути без языка и чужие пути → `null`. */
export function fieldOfPath(path: string): TemplateField | null {
  const field = path.replace(".", "_");
  return isTemplateField(field) ? field : null;
}

function messageOfCode(code: string, t: TFunction): string {
  switch (code) {
    case "unknown_variable":
      return t("notif_templates.err_unknown_variable");
    case "malformed_placeholder":
      return t("notif_templates.err_malformed_placeholder");
    case "no_button":
      return t("notif_templates.err_no_button");
    case "no_subject":
      return t("notif_templates.err_no_subject");
    case "not_disableable":
      return t("notif_templates.err_not_disableable");
    default:
      return t("notif_templates.err_invalid");
  }
}

export interface MappedTemplateError {
  /** Ошибки под полями формы. */
  fields: Partial<Record<TemplateField, string>>;
  /** Общая ошибка над формой: всё, что не привязалось к полю. */
  root: string | null;
}

/**
 * Ошибка сохранения шаблона → тексты под полями. 422 `VALIDATION_FAILED` разбирается по `details.fields[]`
 * (`path` + `code`); ошибки, не привязанные к полю формы (`no_button`, `not_disableable`), и любые другие коды
 * показываются общей строкой.
 */
export function mapTemplateError(
  error: unknown,
  locale: Locale,
  t: TFunction,
): MappedTemplateError {
  const fallback = describeError(error, locale);
  if (!isApiError(error) || error.code !== "VALIDATION_FAILED") {
    return { fields: {}, root: fallback };
  }
  const details = validationDetailsSchema.safeParse(error.details);
  if (!details.success) return { fields: {}, root: fallback };
  const fields: Partial<Record<TemplateField, string>> = {};
  const roots: string[] = [];
  for (const issue of details.data.fields) {
    const field = fieldOfPath(issue.path);
    const message = messageOfCode(issue.code, t);
    if (field) fields[field] ??= message;
    else if (!roots.includes(message)) roots.push(message);
  }
  const unmatched = roots.length > 0 ? roots.join(" ") : null;
  return { fields, root: unmatched ?? (Object.keys(fields).length === 0 ? fallback : null) };
}

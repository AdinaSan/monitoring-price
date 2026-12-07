import { isApiError } from "@pm/api-client";
import type { Locale } from "@pm/i18n";
import { describeError } from "./error-message";
import { validationDetailsSchema } from "./error-details";

export interface MappedFormError<F extends string> {
  /** Ошибки, подсвечивающие поля. */
  fields: Partial<Record<F, string>>;
  /** Общая ошибка над формой; `null` — всё разобрано по полям. */
  root: string | null;
}

interface FormErrorRules<F extends string> {
  isField: (value: string) => value is F;
  /** Текст ошибки поля при 422 `VALIDATION_FAILED`. */
  invalid: (field: F) => string;
  /** Коды, которые привязываются к полю (`CATALOG_CODE_TAKEN` → `code`). */
  byCode?: Readonly<Partial<Record<string, { field: F; message: string }>>>;
}

/** Ошибка сохранения формы справочника → ошибки полей по `details.fields` или коду, остальное — сообщение сервера. */
export function mapFormError<F extends string>(
  error: unknown,
  locale: Locale,
  rules: FormErrorRules<F>,
): MappedFormError<F> {
  const fallback: MappedFormError<F> = { fields: {}, root: describeError(error, locale) };
  if (!isApiError(error)) return fallback;
  const bound = rules.byCode?.[error.code];
  if (bound) {
    const fields: Partial<Record<F, string>> = {};
    fields[bound.field] = bound.message;
    return { fields, root: null };
  }
  if (error.code !== "VALIDATION_FAILED") return fallback;
  const details = validationDetailsSchema.safeParse(error.details);
  if (!details.success) return fallback;
  const fields: Partial<Record<F, string>> = {};
  let unmatched = false;
  for (const issue of details.data.fields) {
    if (rules.isField(issue.path)) fields[issue.path] = rules.invalid(issue.path);
    else unmatched = true;
  }
  return { fields, root: unmatched || Object.keys(fields).length === 0 ? fallback.root : null };
}

/**
 * Переменные, для которых в словаре есть примеры значений (`notif_samples.*`). Остальные в предпросмотре
 * остаются как `{{name}}`, чтобы офис видел, что подстановки для них нет.
 */
export const SAMPLE_VARIABLES = [
  "store",
  "wave",
  "rows",
  "time_left",
  "idle",
  "done",
  "total",
  "photos",
  "warnings",
  "deadline",
  "stores",
  "details",
  "accepted",
  "thanks",
  "link",
  "valid_for",
] as const;

export type SampleVariable = (typeof SAMPLE_VARIABLES)[number];

export function isSampleVariable(name: string): name is SampleVariable {
  return SAMPLE_VARIABLES.some((item) => item === name);
}

/** Переменные писем офису (`notif_samples_email.*`): числа в письмах без согласования слов. */
export const EMAIL_SAMPLE_VARIABLES = [
  "date",
  "markets",
  "rows",
  "regions",
  "region",
  "basket",
  "wave",
  "collected",
  "not_collected",
  "name",
  "operator",
  "phone",
  "invited_phone",
  "link",
] as const;

export type EmailSampleVariable = (typeof EMAIL_SAMPLE_VARIABLES)[number];

export function isEmailSampleVariable(name: string): name is EmailSampleVariable {
  return EMAIL_SAMPLE_VARIABLES.some((item) => item === name);
}

const PLACEHOLDER = /\{\{\s*([a-z_]+)\s*\}\}/g;

/** Подставляет в текст значения переменных; для неизвестной переменной оставляет `{{name}}`. */
export function renderTemplate(source: string, resolve: (name: string) => string | null): string {
  return source.replace(PLACEHOLDER, (match, name: string) => resolve(name) ?? match);
}

import { isApiError } from "@pm/api-client";
import type { Locale } from "@pm/i18n";
import type { TFunction } from "i18next";
import { z } from "zod";
import { describeError, type SystemParameter } from "@/shared/api";

const REASONS = [
  "type_mismatch",
  "below_min",
  "above_max",
  "invalid_format",
  "too_long",
  "relation",
] as const;

/** 422 `PARAMETER_VALUE_INVALID`: ключ параметра и причина отказа. */
const parameterInvalidSchema = z.object({ reason: z.enum(REASONS) });

/**
 * Текст ошибки под полем параметра по `details.reason` (а не по тексту сервера):
 * границы и формат подставляются из описания параметра. Неизвестная форма — сообщение сервера.
 */
export function mapParameterError(
  error: unknown,
  parameter: SystemParameter,
  t: TFunction,
  locale: Locale,
): string {
  if (isApiError(error) && error.code === "PARAMETER_VALUE_INVALID") {
    const details = parameterInvalidSchema.safeParse(error.details);
    if (details.success) {
      return t(`params.err_${details.data.reason}`, {
        min: parameter.min ?? "",
        max: parameter.max ?? "",
        format: parameter.format ? t(`params.format_${parameter.format}`) : "",
      });
    }
  }
  return describeError(error, locale);
}

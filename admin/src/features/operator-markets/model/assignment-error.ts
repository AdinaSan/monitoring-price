import { ApiError } from "@pm/api-client";
import type { Locale } from "@pm/i18n";
import type { TFunction } from "i18next";
import { z } from "zod";
import { describeError } from "@/shared/api";

const NOT_ELIGIBLE = "ASSIGNMENT_OPERATOR_NOT_ELIGIBLE";
const REASONS = ["not_operator", "disabled", "other_region"] as const;
const detailsSchema = z.object({ reason: z.enum(REASONS) });

/** Текст ошибки назначения: для «оператор не подходит» — причина; иначе сообщение сервера. */
export function assignmentErrorText(error: unknown, t: TFunction, locale: Locale): string {
  if (error instanceof ApiError && error.code === NOT_ELIGIBLE) {
    const parsed = detailsSchema.safeParse(error.details);
    if (parsed.success) return t(`operator_markets.not_eligible_${parsed.data.reason}`);
  }
  return describeError(error, locale);
}

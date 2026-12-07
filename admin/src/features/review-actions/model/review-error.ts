import { ApiError } from "@pm/api-client";
import type { Locale } from "@pm/i18n";
import type { TFunction } from "i18next";
import { z } from "zod";
import { describeError } from "@/shared/api";

const reasonSchema = z.object({ reason: z.string() });

/** Причины 409/403 «Проверки», у которых есть свой понятный текст. */
const REASON_KEYS = {
  task_version: "review_screen.conflict_task",
  not_collected: "review_screen.block_not_collected",
  already_sent: "review_screen.block_already_sent",
  rows_not_marked: "review_screen.block_rows_not_marked",
  rows_in_rework: "review_screen.block_rows_in_rework",
  rows_need_attention: "review_screen.block_rows_need_attention",
  four_eyes: "review_screen.approve_four_eyes",
  not_sent: "review_screen.approve_not_sent",
  already_approved: "review_screen.approve_already",
} as const;

function isKnownReason(reason: string): reason is keyof typeof REASON_KEYS {
  return reason in REASON_KEYS;
}

/** Текст ошибки действия проверки: конфликт версий и блоки — своими словами, остальное — текст сервера. */
export function reviewErrorText(error: unknown, t: TFunction, locale: Locale): string {
  if (error instanceof ApiError) {
    if (error.code === "ROW_VERSION_CONFLICT") return t("review_screen.conflict_row");
    const parsed = reasonSchema.safeParse(error.details);
    if (parsed.success && isKnownReason(parsed.data.reason)) {
      return t(REASON_KEYS[parsed.data.reason]);
    }
  }
  return describeError(error, locale);
}

import type { ReviewRow, ReviewRowState } from "../types-review";
import { HTTP, mockError } from "./errors";
import type { MockReviewMarket } from "./review-seed";

/** Ошибки и ответы «Проверки» мока — как у сервера. */
export const CONFLICT_MESSAGES = {
  ru: "Действие сейчас недоступно.",
  uz: "Amal hozir mavjud emas.",
  en: "The action is not available now.",
};
export const VERSION_MESSAGES = {
  ru: "Строку уже изменили. Показана актуальная версия.",
  uz: "Qator allaqachon oʻzgartirilgan. Joriy versiya koʻrsatildi.",
  en: "The row has already changed. The current version is shown.",
};

export function conflict(reason: string) {
  return mockError(HTTP.conflict, "CONFLICT", CONFLICT_MESSAGES, { reason });
}

export function stateOf(market: MockReviewMarket, row: ReviewRow): ReviewRowState {
  return {
    id: row.id,
    task_id: market.taskId,
    status: row.status,
    version: row.version,
    shelf_price: row.shelf_price,
    regular_price: row.regular_price,
    reviewed_at: row.reviewed_at,
  };
}

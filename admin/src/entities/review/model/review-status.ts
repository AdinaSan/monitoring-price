import type { StatusTagStatus } from "@pm/ui";
import type { ReviewMarketStatus, ReviewRow, ReviewRowStatus } from "@/shared/api";

/** Вид тега статуса маркета (токены дизайн-системы). */
export const MARKET_TAG: Readonly<Record<ReviewMarketStatus, StatusTagStatus>> = {
  not_started: "not-started",
  in_progress: "in-progress",
  collected: "collected",
  rework: "rework",
  approved: "approved",
  not_collected: "not-started",
};

/** Вид тега статуса строки. */
export const ROW_TAG: Readonly<Record<ReviewRowStatus, StatusTagStatus>> = {
  not_marked: "unchecked",
  actual: "unchecked",
  entered: "unchecked",
  attention: "warning",
  rework: "error",
  office_checked: "checked",
};

/** Строку можно выбрать для «Принять выбранные»: отмечена оператором и ещё не принята. */
export function isAcceptable(row: Pick<ReviewRow, "status">): boolean {
  return row.status !== "not_marked" && row.status !== "office_checked";
}

/** Отклонение от прошлой цены выше порога системы: сервер ставит предупреждение `price_deviation`. */
export function isDeviationAlert(row: Pick<ReviewRow, "warnings">): boolean {
  return row.warnings.includes("price_deviation") || row.warnings.includes("extra_zero");
}

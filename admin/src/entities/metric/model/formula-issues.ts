import { isApiError } from "@pm/api-client";
import { FORMULA_ISSUES, type FormulaIssue, type FormulaIssueCode } from "@/shared/api";

function isIssueCode(value: unknown): value is FormulaIssueCode {
  return FORMULA_ISSUES.some((code) => code === value);
}

/** Разбирает `details` ответа 422 `METRIC_FORMULA_INVALID` (то же, что `issue` в `/check`); иное — `null`. */
export function formulaIssueFromError(error: unknown): FormulaIssue | null {
  if (!isApiError(error) || error.code !== "METRIC_FORMULA_INVALID") return null;
  const details = error.details;
  if (details === null || !("issue" in details)) return null;
  const { issue, position, token } = details;
  if (!isIssueCode(issue) || typeof position !== "number") return null;
  return { issue, position, token: typeof token === "string" ? token : null };
}

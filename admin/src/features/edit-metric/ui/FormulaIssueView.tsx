import { Banner } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { splitAtIssue } from "@/entities/metric";
import type { FormulaIssue } from "@/shared/api";

interface FormulaIssueViewProps {
  formula: string;
  issue: FormulaIssue;
}

/**
 * Ошибка формулы: сообщение на языке интерфейса и сама формула моноширинным шрифтом с отмеченным
 * символом (`position` из ответа API). Позиция за концом формулы — отметка после последнего символа.
 */
export function FormulaIssueView({ formula, issue }: FormulaIssueViewProps) {
  const { t } = useTranslation();
  const { before, mark, after } = splitAtIssue(formula, issue.position);
  const message = t(`metrics.issue_${issue.issue}`, { token: issue.token ?? "" });
  return (
    <Banner variant="error">
      <p>{message}</p>
      <p
        className="mt-1 font-mono text-label break-all whitespace-pre-wrap"
        aria-label={t("metrics.issue_position", { position: issue.position + 1 })}
      >
        {before}
        <mark className="rounded-tag bg-sku-error-fg px-0.5 text-error-surface">
          {mark === "" ? "␣" : mark}
        </mark>
        {after}
      </p>
    </Banner>
  );
}

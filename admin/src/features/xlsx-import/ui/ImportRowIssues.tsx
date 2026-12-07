import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { ImportIssue } from "@/shared/api";
import { issueText, issueWhere } from "../model/issue-message";

/** Замечания строки: «Строка 14, ячейка G14: цена должна быть больше 0»; ошибка — красным тегом, предупреждение — жёлтым. */
export function ImportRowIssues({
  rowNumber,
  issues,
}: {
  rowNumber: number;
  issues: readonly ImportIssue[];
}) {
  const { t } = useTranslation();
  if (issues.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1">
      {issues.map((issue, index) => (
        <li key={`${issue.code}-${index}`} className="flex flex-wrap items-start gap-2 text-label">
          <StatusTag status={issue.severity === "error" ? "error" : "warning"}>
            {t(`xlsx_import.severity_${issue.severity}`)}
          </StatusTag>
          <span className="min-w-0 flex-1 break-words">
            {t("xlsx_import.issue_line", {
              where: issueWhere(t, rowNumber, issue),
              text: issueText(t, issue),
            })}
          </span>
        </li>
      ))}
    </ul>
  );
}

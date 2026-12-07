import type { TFunction } from "i18next";
import type { ImportIssue } from "@/shared/api";

const NO_VALUE = "—";

/**
 * Текст замечания по коду и параметрам на языке интерфейса (шаблоны — `import_issues.<code>`).
 * Заголовок колонки берётся из самого замечания; значение, которое сервер не отдал
 * (коммерческие колонки без права), заменяется прочерком.
 */
export function issueText(t: TFunction, issue: ImportIssue): string {
  const params: Record<string, string | number> = {
    header: issue.header ?? NO_VALUE,
    value: NO_VALUE,
  };
  for (const [name, value] of Object.entries(issue.params)) {
    if (value !== null) params[name] = value;
  }
  return t(`import_issues.${issue.code}`, params);
}

/** «Строка 14, ячейка G14» — адрес замечания; для замечаний к файлу — пустая строка. */
export function issueWhere(t: TFunction, rowNumber: number | null, issue: ImportIssue): string {
  const parts: string[] = [];
  if (rowNumber !== null) parts.push(t("xlsx_import.row_number", { row: rowNumber }));
  if (issue.cell) parts.push(t("xlsx_import.cell", { cell: issue.cell }));
  return parts.join(", ");
}

import type { ReviewRow } from "@/shared/api";
import { isAcceptable } from "./review-status";

type RowState = Pick<ReviewRow, "status" | "warnings">;

/** У строки есть замечание системы: предупреждение ввода или статус «Внимание». */
export function hasRemark(row: RowState): boolean {
  return row.warnings.length > 0 || row.status === "attention";
}

/** Замечание ещё не разобрано офисом: строку нужно посмотреть. */
export function isOpenRemark(row: RowState): boolean {
  return hasRemark(row) && row.status !== "office_checked" && row.status !== "rework";
}

/**
 * Строку можно принять одной кнопкой «Принять без замечаний»: оператор её отметил, офис ещё не
 * принял, замечаний нет. Строки на доработке ждут оператора и сюда не входят.
 */
export function isClean(row: RowState): boolean {
  return isAcceptable(row) && row.status !== "rework" && !hasRemark(row);
}

export interface RowGroups<Row extends RowState> {
  /** С замечанием системы — их офис смотрит по одной. */
  attention: Row[];
  /** Возвращены оператору. */
  rework: Row[];
  /** Оператор не отметил. */
  notMarked: Row[];
  /** Без замечаний: принимаются одной кнопкой. */
  clean: Row[];
}

/** Строки маркета по тому, что с ними делает офис; порядок внутри групп — как в корзине. */
export function groupRows<Row extends RowState>(rows: readonly Row[]): RowGroups<Row> {
  const groups: RowGroups<Row> = { attention: [], rework: [], notMarked: [], clean: [] };
  for (const row of rows) {
    if (row.status === "not_marked") groups.notMarked.push(row);
    else if (row.status === "rework") groups.rework.push(row);
    else if (hasRemark(row)) groups.attention.push(row);
    else groups.clean.push(row);
  }
  return groups;
}

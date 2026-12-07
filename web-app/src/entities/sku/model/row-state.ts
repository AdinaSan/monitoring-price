import { ROW_STATUS, rowStatusLabelKey, type RowStatus, type RowStatusLabelKey } from "@pm/i18n";
import type { StatusTagStatus } from "@pm/ui";
import type { AppRow } from "@/shared/api/contracts/collection";

interface SkuStatusView {
  /** Визуальный вариант тега кита. */
  tag: StatusTagStatus;
  labelKey: RowStatusLabelKey;
}

/** Статус строки (ТЗ, раздел 7) → вариант тега кита; цвета как в макете Main.dc.html. */
const SKU_STATUS_TAG: Record<RowStatus, StatusTagStatus> = {
  [ROW_STATUS.NOT_MARKED]: "unchecked",
  [ROW_STATUS.ACTUAL]: "collected",
  [ROW_STATUS.ENTERED]: "collected",
  [ROW_STATUS.ATTENTION]: "warning",
  [ROW_STATUS.REWORK]: "rework",
  [ROW_STATUS.OFFICE_CHECKED]: "checked",
};

export function skuStatusView(status: RowStatus): SkuStatusView {
  return { tag: SKU_STATUS_TAG[status], labelKey: rowStatusLabelKey(status) };
}

/**
 * Статусы отмеченной строки (счётчик «внесено/всего»). «Внимание» ставит система после ввода цены —
 * строка отмечена; «На доработке» требует действия оператора и не считается (вопрос к ТЗ: контракт
 * говорит «не в not_marked», макет Tasks показывает 98 из 100 при двух возвращённых строках).
 */
const DONE_STATUSES: readonly RowStatus[] = [
  ROW_STATUS.ACTUAL,
  ROW_STATUS.ENTERED,
  ROW_STATUS.ATTENTION,
  ROW_STATUS.OFFICE_CHECKED,
];

export function isRowDone(row: AppRow): boolean {
  return DONE_STATUSES.includes(row.status);
}

export function countDone(rows: readonly AppRow[]): number {
  return rows.filter(isRowDone).length;
}

/** Есть прошлая цена, по которой строку можно отметить «Актуально» (контракт: иначе строка пропускается). */
export function hasPreviousPrice(row: AppRow): boolean {
  return row.previous?.shelf_price != null;
}

/** «✓ Актуально» доступно для ещё не отмеченной редактируемой строки с прошлой ценой. */
export function canMarkActual(row: AppRow): boolean {
  return row.status === ROW_STATUS.NOT_MARKED && row.editable && hasPreviousPrice(row);
}

/** Строка, которую оператор ещё должен обработать: не отмечена. */
export function isNotMarked(row: AppRow): boolean {
  return row.status === ROW_STATUS.NOT_MARKED;
}

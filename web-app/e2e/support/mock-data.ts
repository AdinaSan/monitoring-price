import { MOCK_CATEGORIES, buildRows } from "../../src/shared/api/collection/mock/fixtures-rows";
import {
  ACTIVE_TASK_ID,
  buildTaskRecords,
} from "../../src/shared/api/collection/mock/fixtures-tasks";
import type { AppRow } from "../../src/shared/api/contracts/collection";

/**
 * Те же фикстуры, из которых мок собирает ответы, поэтому тесты не дублируют названия и цены руками.
 * Числа повторяют начальное состояние мока (`mock-state.ts`): у активного маркета 38 строк уже отмечено.
 */
const ACTIVE_TOTAL = 120;
const ACTIVE_COLLECTED = 38;
const REWORK_TASK_ID = "task-rework";
const REWORK_TOTAL = 100;
const REWORK_ROWS = 2;

export { ACTIVE_TASK_ID, MOCK_CATEGORIES, REWORK_TASK_ID };

/** Первая категория списка: все её неотмеченные строки идут под одной кнопкой «Остальные N — актуальны». */
export const FIRST_CATEGORY_ID = "cat-1";

export const activeRows: readonly AppRow[] = buildRows(ACTIVE_TASK_ID, ACTIVE_TOTAL, {
  collected: ACTIVE_COLLECTED,
  rework: 0,
  withOfficeChecked: true,
});

export const reworkRows: readonly AppRow[] = buildRows(REWORK_TASK_ID, REWORK_TOTAL, {
  collected: REWORK_TOTAL - REWORK_ROWS,
  rework: REWORK_ROWS,
  withOfficeChecked: false,
});

function required<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`Нет в фикстурах мока: ${what}`);
  return value;
}

/** Подпись маркета на карточке задания: у активного — «Сеть Б · Юнусабад». */
export function storeNameOf(taskId: string): string {
  const record = buildTaskRecords().find((item) => item.task.id === taskId);
  return required(record, `задание ${taskId}`).task.store.name;
}

/** Первая неотмеченная строка активного маркета с прошлой ценой. */
export const notMarkedRow: AppRow = required(
  activeRows.find((row) => row.status === "not_marked" && row.previous?.shelf_price != null),
  "неотмеченная строка",
);

/** Вторая неотмеченная строка (для проверок «следующий SKU» и «Актуально»). */
export const secondNotMarkedRow: AppRow = required(
  activeRows.filter((row) => row.status === "not_marked")[1],
  "вторая неотмеченная строка",
);

/** Строка, принятая офисом: только чтение. */
export const officeCheckedRow: AppRow = required(
  activeRows.find((row) => row.status === "office_checked" && row.office_thanks === null),
  "строка «Проверено офисом»",
);

/** Прошлая цена строки на полке, сум. */
export function previousPrice(row: AppRow): number {
  return required(row.previous?.shelf_price ?? undefined, `прошлая цена ${row.id}`);
}

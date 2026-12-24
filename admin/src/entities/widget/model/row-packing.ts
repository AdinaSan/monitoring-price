import type { WidgetSize } from "@/shared/api";

/** Колонок в ряду дашборда (с `lg`; ниже все виджеты во всю ширину). */
export const ROW_COLUMNS = 12;

/** Сколько колонок просит размер: узкий — треть, половина, во всю ширину. */
const SIZE_COLUMNS: Readonly<Record<WidgetSize, number>> = {
  narrow: 4,
  half: 6,
  full: ROW_COLUMNS,
};

/** Растягивает ряд до 12 колонок пропорционально размерам; остаток — тем, у кого больше дробь. */
function fillRow(row: readonly number[]): number[] {
  const total = row.reduce((sum, columns) => sum + columns, 0);
  const exact = row.map((columns) => (columns * ROW_COLUMNS) / total);
  const spans = exact.map(Math.floor);
  const left = ROW_COLUMNS - spans.reduce((sum, columns) => sum + columns, 0);
  const order = exact
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest);
  for (const { index } of order.slice(0, left)) spans[index] = (spans[index] ?? 0) + 1;
  return spans;
}

/**
 * Ширина виджетов в колонках по порядку. Следующий не помещается в остаток ряда — ряд закрывается, и его
 * виджеты растут, чтобы не оставалось пустого места: 4 + 6 → 5 + 7, одинокий 6 → 12.
 */
export function packRows(sizes: readonly WidgetSize[]): number[] {
  const spans: number[] = [];
  let row: number[] = [];
  const close = () => {
    if (row.length > 0) spans.push(...fillRow(row));
    row = [];
  };
  for (const size of sizes) {
    const columns = SIZE_COLUMNS[size];
    if (row.reduce((sum, item) => sum + item, columns) > ROW_COLUMNS) close();
    row.push(columns);
  }
  close();
  return spans;
}

/** Классы ширины: Tailwind собирает только полностью записанные имена. */
const SPAN_CLASSES: Readonly<Record<number, string>> = {
  4: "lg:col-span-4",
  5: "lg:col-span-5",
  6: "lg:col-span-6",
  7: "lg:col-span-7",
  8: "lg:col-span-8",
  [ROW_COLUMNS]: "lg:col-span-12",
};

export function spanClass(columns: number): string {
  return SPAN_CLASSES[columns] ?? "lg:col-span-12";
}

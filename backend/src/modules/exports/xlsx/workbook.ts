/** Ячейка выгрузки: текст, число или живая формула Excel (без `=`). */
export type WorkbookCell =
  | { kind: 'text'; value: string; bold?: boolean; span?: number }
  | { kind: 'number'; value: number; format?: string; bold?: boolean }
  | { kind: 'formula'; formula: string; array: boolean; format?: string }
  | null;

export interface WorkbookSheet {
  name: string;
  rows: WorkbookCell[][];
  /** Сколько верхних строк закрепить (заголовок). */
  frozenRows: number;
  columnWidths?: readonly number[];
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const BASE = ALPHABET.length;

/** Буква столбца по номеру с нуля: 0 → A, 25 → Z, 26 → AA. */
export function columnLetter(index: number): string {
  let n = index + 1;
  let letters = '';
  while (n > 0) {
    const rest = (n - 1) % BASE;
    letters = (ALPHABET[rest] ?? '') + letters;
    n = Math.floor((n - 1) / BASE);
  }
  return letters;
}

/** Абсолютный диапазон столбца по строкам: `$M$4:$M$104`. */
export function columnRange(
  index: number,
  firstRow: number,
  lastRow: number,
): string {
  const column = columnLetter(index);
  return `$${column}$${String(firstRow)}:$${column}$${String(lastRow)}`;
}

export const text = (value: string, bold = false): WorkbookCell => ({
  kind: 'text',
  value,
  bold,
});
export const num = (value: number | null, format?: string): WorkbookCell =>
  value === null ? null : { kind: 'number', value, format };
export const formula = (
  body: string,
  array = false,
  format?: string,
): WorkbookCell => ({
  kind: 'formula',
  formula: body,
  array,
  format,
});

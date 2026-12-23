/** Ячейка книги: текст, число, логическое значение или живая формула Excel (без `=`). */
export type WorkbookCell =
  | { kind: 'text'; value: string; bold?: boolean; span?: number }
  | { kind: 'number'; value: number; format?: string; bold?: boolean }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'formula'; formula: string; array: boolean; format?: string }
  | null;

export interface WorkbookSheet {
  /** Имя листа, до 31 символа. */
  name: string;
  rows: readonly (readonly WorkbookCell[])[];
  /** Сколько верхних строк закрепить (заголовок). */
  frozenRows: number;
  /** Ширина колонок в символах. */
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

export const cellRef = (column: number, row: number): string =>
  `${columnLetter(column)}${String(row + 1)}`;

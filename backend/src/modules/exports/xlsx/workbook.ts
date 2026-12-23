import {
  columnLetter,
  type WorkbookCell,
} from '../../../common/xlsx/ooxml/workbook';

export {
  columnLetter,
  type WorkbookCell,
  type WorkbookSheet,
} from '../../../common/xlsx/ooxml/workbook';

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

import { Injectable } from '@nestjs/common';
import { escapeFormula } from './formula-injection';
import type { WorkbookCell } from './ooxml/workbook';
import { writeWorkbook } from './ooxml/write-workbook';
import { MS_PER_DAY } from '../time/clock';
import { XLSX_DATE_FORMAT } from './xlsx.constants';
import { XlsxWriter } from './xlsx.ports';
import type { XlsxCell, XlsxSheetSpec } from './xlsx.types';

/** Номер дня 01.01.1970 в календаре Excel (отсчёт от 30.12.1899). */
const EXCEL_UNIX_EPOCH_DAY = 25_569;

function toCell(value: XlsxCell, header: boolean): WorkbookCell {
  if (value === null) return null;
  if (value instanceof Date) {
    return {
      kind: 'number',
      value: value.getTime() / MS_PER_DAY + EXCEL_UNIX_EPOCH_DAY,
      format: XLSX_DATE_FORMAT,
    };
  }
  switch (typeof value) {
    case 'string':
      return { kind: 'text', value: escapeFormula(value), bold: header };
    case 'number':
      return { kind: 'number', value };
    case 'boolean':
      return { kind: 'boolean', value };
  }
}

/**
 * Запись xlsx (шаблоны загрузок). Строки экранируются от формула-инъекции, даты — в формате
 * `dd.mm.yyyy`, строки заголовка — жирные и закреплены.
 */
@Injectable()
export class ExcelXlsxWriter extends XlsxWriter {
  write(sheets: readonly XlsxSheetSpec[]): Promise<Buffer> {
    return Promise.resolve(
      writeWorkbook(
        sheets.map((spec) => {
          const headerRows = spec.headerRows ?? 0;
          return {
            name: spec.name,
            rows: spec.rows.map((row, index) =>
              row.map((value) => toCell(value, index < headerRows)),
            ),
            frozenRows: headerRows,
            columnWidths: spec.columnWidths,
          };
        }),
      ),
    );
  }
}

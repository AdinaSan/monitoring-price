import { Injectable } from '@nestjs/common';
import writeXlsxFile, { type Cell, type Row } from 'write-excel-file/node';
import { escapeFormula } from './formula-injection';
import { XLSX_DATE_FORMAT } from './xlsx.constants';
import { XlsxWriter } from './xlsx.ports';
import type { XlsxCell, XlsxSheetSpec } from './xlsx.types';

const BOLD = 'bold';

function toCell(value: XlsxCell, header: boolean): Cell {
  if (value === null) {
    return null;
  }
  if (value instanceof Date) {
    return { value, format: XLSX_DATE_FORMAT };
  }
  if (typeof value === 'string') {
    const text = escapeFormula(value);
    return header ? { value: text, fontWeight: BOLD } : text;
  }
  return value;
}

/**
 * Запись xlsx библиотекой `write-excel-file` (MIT). Строки экранируются от формула-инъекции,
 * даты — в формате `dd.mm.yyyy`, строки заголовка — жирные и закреплены.
 */
@Injectable()
export class ExcelXlsxWriter extends XlsxWriter {
  async write(sheets: readonly XlsxSheetSpec[]): Promise<Buffer> {
    const prepared = sheets.map((spec) => {
      const headerRows = spec.headerRows ?? 0;
      const data: Row[] = spec.rows.map((row, index) =>
        row.map((value) => toCell(value, index < headerRows)),
      );
      return {
        sheet: spec.name,
        data,
        stickyRowsCount: headerRows,
        columns: (spec.columnWidths ?? []).map((width) => ({ width })),
      };
    });
    return writeXlsxFile(prepared).toBuffer();
  }
}

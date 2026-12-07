import { Injectable } from '@nestjs/common';
import writeXlsxFile, { type Cell, type Row } from 'write-excel-file/node';
import { escapeFormula } from '../../../common/xlsx/formula-injection';
import { finishFormulas } from './array-formulas';
import {
  columnLetter,
  type WorkbookCell,
  type WorkbookSheet,
} from './workbook';

const BOLD = 'bold';

function toCell(cell: WorkbookCell): Cell {
  if (cell === null) return null;
  switch (cell.kind) {
    case 'text':
      return {
        value: escapeFormula(cell.value),
        type: String,
        ...(cell.bold ? { fontWeight: BOLD } : {}),
        ...(cell.span && cell.span > 1 ? { columnSpan: cell.span } : {}),
      };
    case 'number':
      return {
        value: cell.value,
        type: Number,
        ...(cell.format ? { format: cell.format } : {}),
        ...(cell.bold ? { fontWeight: BOLD } : {}),
      };
    case 'formula':
      return {
        value: `=${cell.formula}`,
        type: 'Formula',
        ...(cell.format ? { format: cell.format } : {}),
      };
  }
}

/** Книга выгрузки в xlsx: `write-excel-file`, затем формулы приводятся к формату Excel. */
@Injectable()
export class WorkbookWriter {
  async write(sheets: readonly WorkbookSheet[]): Promise<Buffer> {
    const arrays = new Map<number, string[]>();
    const prepared = sheets.map((sheet, sheetIndex) => {
      const refs: string[] = [];
      const data: Row[] = sheet.rows.map((row, rowIndex) =>
        row.map((cell, columnIndex) => {
          if (cell?.kind === 'formula' && cell.array) {
            refs.push(`${columnLetter(columnIndex)}${String(rowIndex + 1)}`);
          }
          return toCell(cell);
        }),
      );
      arrays.set(sheetIndex + 1, refs);
      return {
        sheet: sheet.name,
        data,
        stickyRowsCount: sheet.frozenRows,
        columns: (sheet.columnWidths ?? []).map((width) => ({ width })),
      };
    });
    const buffer = await writeXlsxFile(prepared).toBuffer();
    return finishFormulas(new Uint8Array(buffer), arrays);
  }
}

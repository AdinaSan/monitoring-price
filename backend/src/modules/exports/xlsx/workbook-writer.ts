import { Injectable } from '@nestjs/common';
import { escapeFormula } from '../../../common/xlsx/formula-injection';
import { writeWorkbook } from '../../../common/xlsx/ooxml/write-workbook';
import type { WorkbookSheet } from './workbook';

/** Книга выгрузки в xlsx; текст экранируется от формула-инъекции. */
@Injectable()
export class WorkbookWriter {
  write(sheets: readonly WorkbookSheet[]): Promise<Buffer> {
    return Promise.resolve(
      writeWorkbook(
        sheets.map((sheet) => ({
          ...sheet,
          rows: sheet.rows.map((row) =>
            row.map((cell) =>
              cell?.kind === 'text'
                ? { ...cell, value: escapeFormula(cell.value) }
                : cell,
            ),
          ),
        })),
      ),
    );
  }
}

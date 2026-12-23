import type { SharedStrings } from './shared-strings';
import type { StyleTable } from './style-table';
import { cellRef, type WorkbookCell, type WorkbookSheet } from './workbook';
import { escapeXml, XML_HEADER } from './xml';

const DEFAULT_ROW_HEIGHT = '15';
const PAGE_MARGINS =
  '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>';

interface BookParts {
  strings: SharedStrings;
  styles: StyleTable;
}

function cellXml(
  cell: WorkbookCell,
  ref: string,
  { strings, styles }: BookParts,
): string {
  if (cell === null) return '';
  const style = styles.idOf({
    bold: 'bold' in cell ? cell.bold : false,
    format: 'format' in cell ? cell.format : undefined,
  });
  const open = `<c r="${ref}"${style === 0 ? '' : ` s="${String(style)}"`}`;
  switch (cell.kind) {
    case 'text':
      return `${open} t="s"><v>${String(strings.add(cell.value))}</v></c>`;
    case 'number':
      return `${open}><v>${String(cell.value)}</v></c>`;
    case 'boolean':
      return `${open} t="b"><v>${cell.value ? '1' : '0'}</v></c>`;
    case 'formula': {
      const array = cell.array ? ` t="array" ref="${ref}"` : '';
      return `${open}><f${array}>${escapeXml(cell.formula)}</f></c>`;
    }
  }
}

function viewXml(frozenRows: number, active: boolean): string {
  const selected = active ? ' tabSelected="1"' : '';
  if (frozenRows === 0) {
    return `<sheetView${selected} workbookViewId="0"/>`;
  }
  const first = cellRef(0, frozenRows);
  return `<sheetView${selected} workbookViewId="0"><pane ySplit="${String(frozenRows)}" topLeftCell="${first}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="${first}" sqref="${first}"/></sheetView>`;
}

function columnsXml(widths: readonly number[]): string {
  if (widths.length === 0) return '';
  const columns = widths.map((width, index) => {
    const number = String(index + 1);
    return `<col min="${number}" max="${number}" width="${String(width)}" customWidth="1"/>`;
  });
  return `<cols>${columns.join('')}</cols>`;
}

function mergesXml(rows: WorkbookSheet['rows']): string {
  const merges = rows.flatMap((row, rowIndex) =>
    row.flatMap((cell, column) =>
      cell?.kind === 'text' && cell.span !== undefined && cell.span > 1
        ? [
            `<mergeCell ref="${cellRef(column, rowIndex)}:${cellRef(column + cell.span - 1, rowIndex)}"/>`,
          ]
        : [],
    ),
  );
  return merges.length === 0
    ? ''
    : `<mergeCells count="${String(merges.length)}">${merges.join('')}</mergeCells>`;
}

/** Лист книги. Порядок блоков задан стандартом: старый Excel отвергает другой порядок. */
export function sheetXml(
  sheet: WorkbookSheet,
  active: boolean,
  parts: BookParts,
): string {
  const { rows, frozenRows } = sheet;
  const width = Math.max(1, ...rows.map((row) => row.length));
  const lastCell = cellRef(width - 1, Math.max(0, rows.length - 1));
  const data = rows.map((row, rowIndex) => {
    const cells = row.map((cell, column) =>
      cellXml(cell, cellRef(column, rowIndex), parts),
    );
    return `<row r="${String(rowIndex + 1)}">${cells.join('')}</row>`;
  });
  return [
    XML_HEADER,
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    `<dimension ref="A1:${lastCell}"/>`,
    `<sheetViews>${viewXml(frozenRows, active)}</sheetViews>`,
    `<sheetFormatPr defaultRowHeight="${DEFAULT_ROW_HEIGHT}"/>`,
    columnsXml(sheet.columnWidths ?? []),
    `<sheetData>${data.join('')}</sheetData>`,
    mergesXml(rows),
    PAGE_MARGINS,
    '</worksheet>',
  ].join('');
}

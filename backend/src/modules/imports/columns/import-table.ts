import { XLSX_LIMITS } from '../../../common/xlsx/xlsx.constants';
import {
  type XlsxCell,
  XlsxFileError,
  XlsxFileFailure,
  type XlsxRow,
  type XlsxSheet,
} from '../../../common/xlsx/xlsx.types';
import { isBlankCell } from '../cells/cell-parsers';
import { HEADER_SCAN_ROWS } from '../imports.constants';
import type { IssueLocation } from '../issues/import-issue';
import {
  columnLetter,
  type ImportColumn,
  matchesColumn,
  normalizeHeader,
} from './import-column';

export interface MappedColumn<K extends string> {
  readonly key: K;
  readonly index: number;
  /** Буква колонки Excel (`B`). */
  readonly letter: string;
  /** Заголовок, как он записан в файле. */
  readonly header: string;
}

export interface IgnoredColumn {
  readonly index: number;
  readonly letter: string;
  readonly header: string;
}

/** Где на листе заголовок и какие колонки шаблона в каких колонках файла. */
export interface ImportTable<K extends string> {
  readonly sheetName: string;
  /** Номер строки заголовка в Excel (с 1). */
  readonly headerRow: number;
  readonly columns: ReadonlyMap<K, MappedColumn<K>>;
  /** Колонки файла, которых нет в шаблоне (конкуренты, обороты…): не загружаются. */
  readonly ignored: readonly IgnoredColumn[];
  /** Необязательные колонки шаблона, которых нет в файле. */
  readonly missing: readonly K[];
  readonly rows: readonly DataRow<K>[];
}

export interface DataRow<K extends string> {
  /** Номер строки в Excel (с 1). */
  readonly rowNumber: number;
  readonly cells: ReadonlyMap<K, XlsxCell>;
  /** Ячейки колонок вне шаблона по букве колонки (цены наших магазинов в файле корзины). */
  readonly extra?: ReadonlyMap<string, XlsxCell>;
}

interface HeaderCandidate<K extends string> {
  readonly sheet: XlsxSheet;
  readonly rowIndex: number;
  readonly matches: MappedColumn<K>[];
  readonly ignored: IgnoredColumn[];
}

function matchRow<K extends string>(
  sheet: XlsxSheet,
  rowIndex: number,
  row: XlsxRow,
  columns: readonly ImportColumn<K>[],
): HeaderCandidate<K> {
  const matches: MappedColumn<K>[] = [];
  const ignored: IgnoredColumn[] = [];
  row.forEach((cell, index) => {
    if (typeof cell !== 'string' || isBlankCell(cell)) {
      return;
    }
    const normalized = normalizeHeader(cell);
    const column = columns.find((candidate) =>
      matchesColumn(candidate, normalized),
    );
    const letter = columnLetter(index);
    if (column === undefined) {
      ignored.push({ index, letter, header: cell.trim() });
    } else {
      matches.push({ key: column.key, index, letter, header: cell.trim() });
    }
  });
  return { sheet, rowIndex, matches, ignored };
}

const requiredFound = <K extends string>(
  candidate: HeaderCandidate<K>,
  required: readonly ImportColumn<K>[],
) =>
  required.filter((column) =>
    candidate.matches.some((match) => match.key === column.key),
  ).length;

/** Первый лист и строка, где есть все обязательные колонки шаблона. */
function findHeader<K extends string>(
  sheets: readonly XlsxSheet[],
  columns: readonly ImportColumn<K>[],
): HeaderCandidate<K> {
  const required = columns.filter((column) => column.required);
  let best: HeaderCandidate<K> | null = null;
  for (const sheet of sheets) {
    const scan = sheet.rows.slice(0, HEADER_SCAN_ROWS);
    for (const [rowIndex, row] of scan.entries()) {
      const candidate = matchRow(sheet, rowIndex, row, columns);
      const found = requiredFound(candidate, required);
      if (found === required.length) {
        return candidate;
      }
      if (best === null || found > requiredFound(best, required)) {
        best = candidate;
      }
    }
  }
  const present = best?.matches ?? [];
  throw new XlsxFileError(XlsxFileFailure.MissingColumns, {
    missing: required
      .filter((column) => !present.some((match) => match.key === column.key))
      .map((column) => column.key),
    expected_headers: required.map((column) => column.header),
  });
}

function assertNoDuplicates<K extends string>(matches: MappedColumn<K>[]) {
  const duplicates = matches.filter((match, index) =>
    matches.some((other, at) => at < index && other.key === match.key),
  );
  if (duplicates.length > 0) {
    throw new XlsxFileError(XlsxFileFailure.DuplicateColumns, {
      columns: matches
        .filter((match) => duplicates.some((dup) => dup.key === match.key))
        .map((match) => `${match.letter}: ${match.header}`),
    });
  }
}

/**
 * Находит заголовок, сопоставляет колонки шаблона и собирает строки данных под ним.
 * Пустые строки (все колонки шаблона пусты — подзаголовки, «Итого», отступы) пропускаются.
 * Файл целиком отклоняется (`XlsxFileError`): нет обязательных колонок, колонка дважды,
 * нет данных, строк больше предела.
 */
export function readImportTable<K extends string>(
  sheets: readonly XlsxSheet[],
  columns: readonly ImportColumn<K>[],
): ImportTable<K> {
  if (sheets.length === 0) {
    throw new XlsxFileError(XlsxFileFailure.FileEmpty);
  }
  const header = findHeader(sheets, columns);
  assertNoDuplicates(header.matches);
  const mapped = new Map(header.matches.map((match) => [match.key, match]));
  const rows: DataRow<K>[] = [];
  const dataRows = header.sheet.rows.slice(header.rowIndex + 1);
  for (const [offset, row] of dataRows.entries()) {
    const cells = new Map<K, XlsxCell>(
      header.matches.map((match) => [match.key, row[match.index] ?? null]),
    );
    if ([...cells.values()].every(isBlankCell)) {
      continue;
    }
    if (rows.length >= XLSX_LIMITS.MAX_DATA_ROWS) {
      throw new XlsxFileError(XlsxFileFailure.TooManyRows, {
        max_rows: XLSX_LIMITS.MAX_DATA_ROWS,
      });
    }
    const extra = new Map<string, XlsxCell>(
      header.ignored.map((column) => [
        column.letter,
        row[column.index] ?? null,
      ]),
    );
    rows.push({ rowNumber: header.rowIndex + offset + 2, cells, extra });
  }
  if (rows.length === 0) {
    throw new XlsxFileError(XlsxFileFailure.NoDataRows);
  }
  return {
    sheetName: header.sheet.name,
    headerRow: header.rowIndex + 1,
    columns: mapped,
    ignored: header.ignored,
    missing: columns
      .filter((column) => !mapped.has(column.key))
      .map((column) => column.key),
    rows,
  };
}

/** Где замечание: колонка шаблона, её заголовок в файле и адрес ячейки (`J15`). */
export function cellLocation<K extends string>(
  table: ImportTable<K>,
  key: K,
  rowNumber: number,
): IssueLocation {
  const column = table.columns.get(key);
  return {
    column: key,
    header: column?.header ?? null,
    cell: column === undefined ? null : `${column.letter}${rowNumber}`,
  };
}

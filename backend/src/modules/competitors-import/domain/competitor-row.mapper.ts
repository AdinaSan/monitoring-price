import type { ChainKind } from '../../../common/enums';
import type { XlsxCell } from '../../../common/xlsx/xlsx.types';
import {
  cellFail,
  cellOk,
  type CellOutcome,
} from '../../imports/cells/cell-outcome';
import { displayValue, readText } from '../../imports/cells/cell-parsers';
import {
  cellLocation,
  type DataRow,
  type ImportTable,
} from '../../imports/columns/import-table';
import { ImportIssueCode } from '../../imports/issues/import-issue-code.enum';
import {
  type ImportIssue,
  importIssue,
} from '../../imports/issues/import-issue';
import { LOCATION_LIMITS } from '../../locations/shared/location-schemas';
import {
  COMPETITOR_IMPORT_COLUMNS,
  CompetitorImportColumn as C,
  KIND_ALIASES,
  KIND_LABEL,
} from '../competitors-import.columns';
import type { CompetitorImportValues } from '../competitors-import.kind';

export interface MappedCompetitorRow {
  readonly rowNumber: number;
  readonly values: CompetitorImportValues;
  readonly issues: readonly ImportIssue[];
}

const REQUIRED: ReadonlySet<C> = new Set(
  COMPETITOR_IMPORT_COLUMNS.filter((column) => column.required).map(
    (column) => column.key,
  ),
);
const KINDS_ALLOWED = Object.values(KIND_LABEL).join(', ');

const textUpTo =
  (max: number) =>
  (cell: XlsxCell): CellOutcome<string | null> => {
    const text = readText(cell);
    return text.ok && text.value !== null && text.value.length > max
      ? cellFail(ImportIssueCode.ValueTooLong, { max })
      : text;
  };

function readKind(cell: XlsxCell): CellOutcome<ChainKind | null> {
  const text = readText(cell);
  if (!text.ok) return text;
  if (text.value === null) return cellOk(null);
  const kind = KIND_ALIASES.get(text.value.toLowerCase());
  return kind === undefined
    ? cellFail(ImportIssueCode.InvalidValue, {
        value: displayValue(cell),
        allowed: KINDS_ALLOWED,
      })
    : cellOk(kind);
}

function readCode(cell: XlsxCell): CellOutcome<string | null> {
  const text = readText(cell);
  return text.ok && text.value !== null
    ? cellOk(text.value.toUpperCase())
    : text;
}

type Readers = {
  readonly [K in C]: (cell: XlsxCell) => CellOutcome<CompetitorImportValues[K]>;
};

const READERS: Readers = {
  [C.Competitor]: textUpTo(LOCATION_LIMITS.NAME_MAX_LENGTH),
  [C.Kind]: readKind,
  [C.City]: readText,
  [C.Store]: textUpTo(LOCATION_LIMITS.NAME_MAX_LENGTH),
  [C.Address]: textUpTo(LOCATION_LIMITS.ADDRESS_MAX_LENGTH),
  [C.OurStore]: readCode,
};

/** Разбор ячеек строки: значения и замечания с адресом ячейки. */
export function mapCompetitorRow(
  row: DataRow<C>,
  table: ImportTable<C>,
): MappedCompetitorRow {
  const issues: ImportIssue[] = [];
  const read = <K extends C>(key: K): CompetitorImportValues[K] | null => {
    if (!table.columns.has(key)) return null;
    const location = cellLocation(table, key, row.rowNumber);
    const outcome = READERS[key](row.cells.get(key) ?? null);
    if (!outcome.ok) {
      issues.push(importIssue(outcome.code, location, outcome.params));
      return null;
    }
    if (outcome.value === null && REQUIRED.has(key)) {
      issues.push(importIssue(ImportIssueCode.ValueRequired, location));
    }
    return outcome.value;
  };
  return {
    rowNumber: row.rowNumber,
    values: {
      competitor: read(C.Competitor),
      kind: read(C.Kind),
      city: read(C.City),
      store: read(C.Store),
      address: read(C.Address),
      our_store_code: read(C.OurStore),
    },
    issues,
  };
}

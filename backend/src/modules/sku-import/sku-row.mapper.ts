import { type PackUnit, SkuSource } from '../../common/enums';
import type { XlsxCell } from '../../common/xlsx/xlsx.types';
import type { SkuRowInput } from '../skus/dto/sku-row-input.dto';
import { packFromName } from '../skus/sku-pack-from-name';
import { SKU_LIMITS } from '../skus/skus.constants';
import type { CellOutcome } from '../imports/cells/cell-outcome';
import { cellFail, cellOk } from '../imports/cells/cell-outcome';
import {
  displayValue,
  readNumber,
  readText,
} from '../imports/cells/cell-parsers';
import type { DataRow, ImportTable } from '../imports/columns/import-table';
import { ImportIssueCode } from '../imports/issues/import-issue-code.enum';
import { type ImportIssue, importIssue } from '../imports/issues/import-issue';
import { PACK_UNIT_ALIASES, SkuImportColumn as C } from './sku-import.columns';
import { readSkuSets } from './sku-sets.parser';
import type { SkuImportValues } from './sku-import.kind';

/** Строка файла справочника после разбора ячеек. */
export interface MappedSkuRow {
  readonly rowNumber: number;
  readonly values: SkuImportValues;
  /** Замечания разбора ячеек (не число, обязательное пусто…). */
  readonly issues: readonly ImportIssue[];
  /** Колонки с замечаниями — их ошибки проверки справочника не дублируем. */
  readonly flagged: ReadonlySet<string>;
}

const PACK_UNITS_ALLOWED = 'g, kg, ml, l, pcs (г, кг, мл, л, шт)';

function readPackUnit(cell: XlsxCell): CellOutcome<PackUnit | null> {
  const text = readText(cell);
  if (!text.ok || text.value === null) {
    return text.ok ? cellOk(null) : text;
  }
  const unit = PACK_UNIT_ALIASES[text.value.toLowerCase().replace(/\.$/, '')];
  return unit === undefined
    ? cellFail(ImportIssueCode.InvalidValue, {
        value: displayValue(cell),
        allowed: PACK_UNITS_ALLOWED,
      })
    : cellOk(unit);
}

type Readers = {
  readonly [K in C]: (cell: XlsxCell) => CellOutcome<SkuImportValues[K]>;
};

const READERS: Readers = {
  [C.Code]: readText,
  [C.Name]: readText,
  [C.CategorySapCode]: readText,
  [C.CategoryName]: readText,
  [C.Brand]: readText,
  [C.PackQty]: (cell) =>
    readNumber(cell, {
      sign: 'positive',
      scale: 3,
      max: SKU_LIMITS.PACK_QTY_MAX,
    }),
  [C.PackUnit]: readPackUnit,
  [C.Spec]: readText,
  [C.Ean]: readText,
  [C.KmNumber]: (cell) =>
    readNumber(cell, {
      sign: 'positive',
      integer: true,
      max: SKU_LIMITS.KM_NUMBER_MAX,
    }),
  [C.Sets]: readSkuSets,
};

const REQUIRED: ReadonlySet<C> = new Set([C.Code, C.Name]);

/** Разбор ячеек строки: значения и замечания по колонкам. */
export function mapSkuRow(
  row: DataRow<C>,
  table: ImportTable<C>,
): MappedSkuRow {
  const issues: ImportIssue[] = [];
  const flagged = new Set<string>();
  const read = <K extends C>(key: K): SkuImportValues[K] | null => {
    const column = table.columns.get(key);
    if (column === undefined) {
      return null;
    }
    const location = {
      column: key,
      header: column.header,
      cell: `${column.letter}${row.rowNumber}`,
    };
    const outcome = READERS[key](row.cells.get(key) ?? null);
    if (!outcome.ok) {
      issues.push(importIssue(outcome.code, location, outcome.params));
      flagged.add(key);
      return null;
    }
    if (outcome.value === null && REQUIRED.has(key)) {
      issues.push(importIssue(ImportIssueCode.ValueRequired, location));
      flagged.add(key);
    }
    return outcome.value;
  };
  const parsed: SkuImportValues = {
    code: read(C.Code),
    name: read(C.Name),
    category_sap_code: read(C.CategorySapCode),
    category_name: read(C.CategoryName),
    brand: read(C.Brand),
    pack_qty: read(C.PackQty),
    pack_unit: read(C.PackUnit),
    spec: read(C.Spec),
    ean: read(C.Ean),
    km_number: read(C.KmNumber),
    sets: read(C.Sets),
  };
  return {
    rowNumber: row.rowNumber,
    values: withPackFromName(parsed),
    issues,
    flagged,
  };
}

/** Колонок фасовки нет или они пусты — фасовка из наименования («1,5л», «900г», «вес»; Q-46). */
function withPackFromName(values: SkuImportValues): SkuImportValues {
  if (
    values.pack_qty !== null ||
    values.pack_unit !== null ||
    values.name === null
  ) {
    return values;
  }
  const pack = packFromName(values.name);
  return pack === null
    ? values
    : { ...values, pack_qty: pack.qty, pack_unit: pack.unit };
}

/** Вход `SkuBulkService`: пустые ячейки — «не передано» (поле SKU не меняется). */
export function toSkuRowInput(values: SkuImportValues): SkuRowInput {
  return {
    code: values.code ?? '',
    source: SkuSource.Xlsx,
    name: values.name ?? '',
    category_sap_code: values.category_sap_code,
    category_name: values.category_name,
    brand: values.brand,
    pack_qty: values.pack_qty,
    pack_unit: values.pack_unit,
    spec: values.spec,
    ean: values.ean,
    km_number: values.km_number,
    sets: values.sets,
  };
}

import { ImportRowAction } from '../../../common/enums';
import type { XlsxCell } from '../../../common/xlsx/xlsx.types';
import { BasketImportColumn as C } from '../../basket-versions/import/basket-import.columns';
import type { CellOutcome } from '../../imports/cells/cell-outcome';
import {
  displayValue,
  isBlankCell,
  parseNumberText,
  readNumber,
  readText,
} from '../../imports/cells/cell-parsers';
import {
  cellLocation,
  type DataRow,
  type ImportTable,
} from '../../imports/columns/import-table';
import {
  hasErrors,
  type PreparedImportRow,
} from '../../imports/import-summary';
import { ImportIssueCode } from '../../imports/issues/import-issue-code.enum';
import {
  type ImportIssue,
  importIssue,
} from '../../imports/issues/import-issue';
import {
  COMPETITOR_PRICE_KEY,
  HISTORY_PRICE_RULE,
  HISTORY_SALES_RULE,
} from '../history-import.constants';
import type { HistoryRowValues } from '../history-import.kind';
import type { MatchedBlock } from './competitor-blocks';

/** SKU справочника по коду SAP (архивные тоже: история). */
export type SkuByCode = ReadonlyMap<string, string>;

/**
 * Строка листа прошлой волны → строка отчёта (BE-11.04). Ошибки: нет кода, цены Korzinka
 * или объёма, не число, повтор кода. SKU нет в справочнике — предупреждение, строка пропускается.
 * Цена конкурента: число больше 0 — найден; 0, пусто, текст («Товар отсутствует») или ошибка
 * формулы — не найден (как в Excel отдела: СУММЕСЛИ по «>0»).
 */
export function mapHistoryRows(
  table: ImportTable<C>,
  blocks: readonly MatchedBlock[],
  skus: SkuByCode,
): PreparedImportRow<HistoryRowValues>[] {
  const firstRow = new Map<string, number>();
  return table.rows.map((row) => {
    const issues: ImportIssue[] = [];
    const read = <T>(key: C, parse: (cell: XlsxCell) => CellOutcome<T>) => {
      const outcome = parse(row.cells.get(key) ?? null);
      if (outcome.ok) return outcome.value;
      issues.push(
        importIssue(
          outcome.code,
          cellLocation(table, key, row.rowNumber),
          outcome.params,
        ),
      );
      return null;
    };
    const code = read(C.SapCode, readText);
    const ourPrice = read(C.OurPrice, (cell) =>
      readNumber(cell, HISTORY_PRICE_RULE),
    );
    const salesVolume = read(C.SalesVolume, (cell) =>
      readNumber(cell, HISTORY_SALES_RULE),
    );
    for (const [key, value] of [
      [C.SapCode, code],
      [C.OurPrice, ourPrice],
      [C.SalesVolume, salesVolume],
    ] as const) {
      if (value === null && !issues.some((issue) => issue.column === key)) {
        issues.push(
          importIssue(
            ImportIssueCode.ValueRequired,
            cellLocation(table, key, row.rowNumber),
          ),
        );
      }
    }
    if (salesVolume === 0) {
      issues.push(
        importIssue(
          ImportIssueCode.SalesVolumeZero,
          cellLocation(table, C.SalesVolume, row.rowNumber),
        ),
      );
    }
    if (code !== null) {
      const first = firstRow.get(code);
      if (first === undefined) firstRow.set(code, row.rowNumber);
      else
        issues.push(
          importIssue(
            ImportIssueCode.DuplicateInFile,
            cellLocation(table, C.SapCode, row.rowNumber),
            { code, first_row: first },
          ),
        );
    }
    const prices = blocks.map((block) => ({
      chain_id: block.chainId,
      price: competitorPrice(row, block, issues),
    }));
    const skuId = code === null ? null : (skus.get(code) ?? null);
    if (code !== null && skuId === null) {
      issues.push(
        importIssue(
          ImportIssueCode.SkuSkipped,
          cellLocation(table, C.SapCode, row.rowNumber),
          { code },
        ),
      );
    }
    const invalid = hasErrors(issues);
    return {
      rowNumber: row.rowNumber,
      key: code,
      action: invalid
        ? ImportRowAction.Invalid
        : skuId === null
          ? ImportRowAction.Unchanged
          : ImportRowAction.Create,
      issues,
      values: {
        sku_id: skuId,
        our_price: ourPrice,
        sales_volume: salesVolume,
        prices,
      },
    };
  });
}

function competitorPrice(
  row: DataRow<C>,
  block: MatchedBlock,
  issues: ImportIssue[],
): number | null {
  const cell = row.extra?.get(block.letter) ?? null;
  if (isBlankCell(cell)) return null;
  const number =
    typeof cell === 'number'
      ? cell
      : typeof cell === 'string'
        ? parseNumberText(cell)
        : Number.NaN;
  if (number === null) return null;
  const outcome = readNumber(
    Number.isNaN(number) ? displayValue(cell) : number,
    { ...HISTORY_PRICE_RULE, sign: 'non_negative' },
  );
  if (!outcome.ok) {
    issues.push(
      importIssue(
        outcome.code,
        {
          column: COMPETITOR_PRICE_KEY,
          header: block.name,
          cell: `${block.letter}${String(row.rowNumber)}`,
        },
        outcome.params,
      ),
    );
    return null;
  }
  return outcome.value === null || outcome.value === 0 ? null : outcome.value;
}

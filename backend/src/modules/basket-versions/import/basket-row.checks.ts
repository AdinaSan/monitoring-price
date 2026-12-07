import { ImportRowAction } from '../../../common/enums';
import {
  cellLocation,
  type ImportTable,
} from '../../imports/columns/import-table';
import { ImportIssueCode } from '../../imports/issues/import-issue-code.enum';
import {
  type ImportIssue,
  importIssue,
} from '../../imports/issues/import-issue';
import {
  hasErrors,
  type PreparedImportRow,
} from '../../imports/import-summary';
import {
  type ComparableItem,
  itemChanges,
  percentChange,
} from '../comparison/version-comparison';
import { BasketImportColumn as C } from './basket-import.columns';
import type { BasketImportValues } from './basket-import.kind';
import type { MappedBasketRow } from './basket-row.mapper';

/** SKU справочника для проверки кода из файла. */
export interface CatalogSku {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly archived: boolean;
}

export interface BasketCheckContext {
  readonly table: ImportTable<C>;
  readonly skuByCode: ReadonlyMap<string, CatalogSku>;
  /** Строки активной версии по id SKU. */
  readonly previousBySku: ReadonlyMap<string, ComparableItem>;
  /** Порог «Внимание» для изменения цены, % (параметр `price_deviation_threshold_percent`). */
  readonly thresholdPercent: number;
  readonly validFrom: string;
}

export interface CheckedBasketRows {
  readonly rows: PreparedImportRow<BasketImportValues>[];
  /** Строки без ошибок — будущий состав версии (для сравнения и записи). */
  readonly items: ComparableItem[];
}

function priceWarnings(
  row: MappedBasketRow,
  previous: ComparableItem | undefined,
  ctx: BasketCheckContext,
): ImportIssue[] {
  const at = (key: C) => cellLocation(ctx.table, key, row.rowNumber);
  const issues: ImportIssue[] = [];
  const pairs = [
    [C.OurPrice, previous?.our_price ?? null, row.our_price],
    [
      C.OurRegularPrice,
      previous?.our_regular_price ?? null,
      row.our_regular_price,
    ],
  ] as const;
  for (const [key, before, after] of pairs) {
    const change =
      before === null || after === null ? null : percentChange(before, after);
    if (change !== null && Math.abs(change) > ctx.thresholdPercent) {
      issues.push(
        importIssue(ImportIssueCode.PriceChangeOverThreshold, at(key), {
          previous: before,
          current: after,
          change_percent: change,
          threshold_percent: ctx.thresholdPercent,
        }),
      );
    }
  }
  if (row.sales_volume === 0) {
    issues.push(
      importIssue(ImportIssueCode.SalesVolumeZero, at(C.SalesVolume)),
    );
  }
  if (
    row.our_price !== null &&
    row.our_regular_price !== null &&
    row.our_regular_price < row.our_price
  ) {
    issues.push(
      importIssue(
        ImportIssueCode.RegularPriceBelowPrice,
        at(C.OurRegularPrice),
        {
          price: row.our_price,
          regular_price: row.our_regular_price,
        },
      ),
    );
  }
  if (row.our_promo_until !== null && row.our_promo_until < ctx.validFrom) {
    issues.push(
      importIssue(ImportIssueCode.PromoEnded, at(C.OurPromoUntil), {
        date: row.our_promo_until,
        valid_from: ctx.validFrom,
      }),
    );
  }
  return issues;
}

function catalogIssues(
  row: MappedBasketRow,
  sku: CatalogSku | undefined,
  firstRow: number | undefined,
  ctx: BasketCheckContext,
): ImportIssue[] {
  if (row.code === null) {
    return [];
  }
  const at = cellLocation(ctx.table, C.SapCode, row.rowNumber);
  if (firstRow !== undefined) {
    return [
      importIssue(ImportIssueCode.DuplicateInFile, at, {
        code: row.code,
        first_row: firstRow,
      }),
    ];
  }
  if (sku === undefined) {
    return [importIssue(ImportIssueCode.SkuNotFound, at, { code: row.code })];
  }
  return sku.archived
    ? [importIssue(ImportIssueCode.SkuArchived, at, { code: row.code })]
    : [];
}

interface OurValues {
  readonly our_price: number | null;
  readonly our_regular_price: number | null;
  readonly our_promo_until: string | null;
  readonly sales_volume: number | null;
  readonly purchase_price: number | null;
}

const ourValues = (item: OurValues) => ({
  our_price: item.our_price,
  our_regular_price: item.our_regular_price,
  our_promo_until: item.our_promo_until,
  sales_volume: item.sales_volume,
  purchase_price: item.purchase_price,
});

/**
 * Проверки строк по справочнику и активной версии. Ошибки: код не найден (сначала загрузите
 * справочник), SKU в архиве, дубль кода. Предупреждения: объём 0, цена без РМ ниже РЦ,
 * акция закончилась до начала версии, цена изменилась больше порога.
 */
export function checkBasketRows(
  mapped: readonly MappedBasketRow[],
  ctx: BasketCheckContext,
): CheckedBasketRows {
  const firstRowByCode = new Map<string, number>();
  const rows: PreparedImportRow<BasketImportValues>[] = [];
  const items: ComparableItem[] = [];
  for (const row of mapped) {
    const firstRow =
      row.code === null ? undefined : firstRowByCode.get(row.code);
    if (row.code !== null && firstRow === undefined) {
      firstRowByCode.set(row.code, row.rowNumber);
    }
    const sku = row.code === null ? undefined : ctx.skuByCode.get(row.code);
    const previous =
      sku === undefined ? undefined : ctx.previousBySku.get(sku.id);
    const issues = [
      ...row.issues,
      ...catalogIssues(row, sku, firstRow, ctx),
      ...priceWarnings(row, previous, ctx),
    ];
    const item: ComparableItem | null =
      !hasErrors(issues) && sku !== undefined && row.sales_volume !== null
        ? {
            ...ourValues(row),
            sales_volume: row.sales_volume,
            sku_id: sku.id,
            sku_code: sku.code,
            sku_name: sku.name,
          }
        : null;
    if (item !== null) {
      items.push(item);
    }
    rows.push({
      rowNumber: row.rowNumber,
      key: row.code,
      action:
        item === null
          ? ImportRowAction.Invalid
          : previous === undefined
            ? ImportRowAction.Create
            : Object.keys(itemChanges(previous, item)).length > 0
              ? ImportRowAction.Update
              : ImportRowAction.Unchanged,
      issues,
      values: {
        sku_id: sku?.id ?? null,
        sku_code: row.code,
        name: row.name,
        catalog_name: sku?.name ?? null,
        ...ourValues(row),
        store_prices: [...row.store_prices],
        previous: previous === undefined ? null : ourValues(previous),
      },
    });
  }
  return { rows, items };
}

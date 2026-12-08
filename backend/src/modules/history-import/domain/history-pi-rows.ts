import { ChainKind } from '../../../common/enums';
import { FormulaField } from '../../metrics/formula';
import type { PiRow } from '../../pi/domain/pi-rows';

/** Сохранённая строка прошлой волны с данными справочника для разрезов. */
export interface HistorySourceRow {
  historyWaveId: string;
  regionId: string;
  chainId: string;
  chainKind: ChainKind;
  skuId: string;
  categoryId: string | null;
  kmNumber: number | null;
  ourPrice: number | null;
  salesQty: number;
  competitorPrice: number | null;
}

/**
 * Строка прошлой волны → строка «SKU × конкурент» для формул метрик (BE-11.04). Цены в файле
 * отдела уже итоговые (аналог пересчитан, промо учтено, базар — средняя), поэтому идут как есть:
 * без признаков аналога и промо и без проверки «в 2 раза» — файл сверен офисом.
 * Категория и КМ — из текущего справочника SKU.
 */
export function historyPiRow(row: HistorySourceRow): PiRow {
  return {
    chainId: row.chainId,
    regionId: row.regionId,
    skuId: row.skuId,
    categoryId: row.categoryId,
    kmNumber: row.kmNumber,
    sourceRowId: `${row.historyWaveId}:${row.chainId}:${row.skuId}`,
    pendingCheck: false,
    values: {
      [FormulaField.OurPrice]: row.ourPrice,
      [FormulaField.CompetitorPrice]: row.competitorPrice,
      [FormulaField.ShelfPrice]: row.competitorPrice,
      [FormulaField.PricePerOurPack]: row.competitorPrice,
      [FormulaField.RegularPrice]: null,
      [FormulaField.SalesQty]: row.salesQty,
      [FormulaField.PurchasePrice]: null,
      [FormulaField.Found]: row.competitorPrice !== null,
      [FormulaField.IsAnalog]: false,
      [FormulaField.IsPromo]: false,
      [FormulaField.IsBazaar]: row.chainKind === ChainKind.Bazaar,
    },
  };
}

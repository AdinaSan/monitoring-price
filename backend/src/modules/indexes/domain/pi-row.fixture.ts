import { FormulaField } from '../../metrics/formula';
import type { PiRow } from '../../pi/domain/pi-rows';

/** Строка «SKU × конкурент» для тестов индексов: цена null — товар не найден. */
export function piRow(
  chainId: string,
  skuId: string,
  prices: { our: number | null; competitor: number | null; qty: number },
  extra: {
    regionId?: string;
    categoryId?: string | null;
    kmNumber?: number | null;
    analog?: boolean;
    bazaar?: boolean;
  } = {},
): PiRow {
  return {
    chainId,
    regionId: extra.regionId ?? 'tashkent',
    skuId,
    categoryId: extra.categoryId ?? null,
    kmNumber: extra.kmNumber ?? null,
    sourceRowId: `${chainId}:${skuId}`,
    pendingCheck: false,
    values: {
      [FormulaField.OurPrice]: prices.our,
      [FormulaField.CompetitorPrice]: prices.competitor,
      [FormulaField.SalesQty]: prices.qty,
      [FormulaField.Found]: prices.competitor !== null,
      [FormulaField.IsAnalog]: extra.analog ?? false,
      [FormulaField.IsPromo]: false,
      [FormulaField.IsBazaar]: extra.bazaar ?? false,
    },
  };
}

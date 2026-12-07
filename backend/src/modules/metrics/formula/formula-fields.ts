/** Тип значения поля строки в формуле метрики. */
export enum FormulaFieldType {
  Number = 'number',
  Boolean = 'boolean',
}

/**
 * Поля строки «SKU × конкурент», доступные в формулах метрик (BE-5.16). Значения собирает расчёт
 * (BE-5.07/5.18); пустое значение (`null`) — нет данных: строка не входит в агрегат, где поле используется.
 */
export enum FormulaField {
  /** Наша цена для сравнения (опорный/зональный магазин или РЦ корзины), сум. */
  OurPrice = 'our_price',
  /** Цена конкурента для сравнения: на нашу фасовку и по правилам типа промо, сум. */
  CompetitorPrice = 'competitor_price',
  /** Цена на полке, как внёс оператор, без пересчёта, сум. */
  ShelfPrice = 'shelf_price',
  /** Цена на полке в пересчёте на нашу фасовку (без правил промо), сум. */
  PricePerOurPack = 'price_per_our_pack',
  /** Обычная цена конкурента без акции, если указана, сум. */
  RegularPrice = 'regular_price',
  /** Объём продаж SKU по всей сети за 10 дней до волны, шт. */
  SalesQty = 'sales_qty',
  /** Медиана рынка по SKU — значение метрики `market_median` для этого SKU, сум. */
  MarketMedian = 'market_median',
  /** Закупочная цена SKU, сум (только для офиса). */
  PurchasePrice = 'purchase_price',
  /** Товар найден у конкурента и цена идёт в сравнение. */
  Found = 'found',
  /** Цена взята с аналога. */
  IsAnalog = 'is_analog',
  /** У конкурента акция на этот товар. */
  IsPromo = 'is_promo',
  /** Конкурент — базар. */
  IsBazaar = 'is_bazaar',
}

export const FORMULA_FIELD_TYPES: Readonly<
  Record<FormulaField, FormulaFieldType>
> = {
  [FormulaField.OurPrice]: FormulaFieldType.Number,
  [FormulaField.CompetitorPrice]: FormulaFieldType.Number,
  [FormulaField.ShelfPrice]: FormulaFieldType.Number,
  [FormulaField.PricePerOurPack]: FormulaFieldType.Number,
  [FormulaField.RegularPrice]: FormulaFieldType.Number,
  [FormulaField.SalesQty]: FormulaFieldType.Number,
  [FormulaField.MarketMedian]: FormulaFieldType.Number,
  [FormulaField.PurchasePrice]: FormulaFieldType.Number,
  [FormulaField.Found]: FormulaFieldType.Boolean,
  [FormulaField.IsAnalog]: FormulaFieldType.Boolean,
  [FormulaField.IsPromo]: FormulaFieldType.Boolean,
  [FormulaField.IsBazaar]: FormulaFieldType.Boolean,
};

const FIELD_NAMES: ReadonlySet<string> = new Set(Object.values(FormulaField));

export function isFormulaField(name: string): name is FormulaField {
  return FIELD_NAMES.has(name);
}

/** Значение поля в строке: `null` или отсутствие ключа — нет данных. */
export type FormulaValue = number | boolean | null;

/** Строка данных для расчёта метрики. */
export type FormulaRow = Partial<Readonly<Record<FormulaField, FormulaValue>>>;

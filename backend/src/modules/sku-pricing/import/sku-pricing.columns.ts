import {
  BASKET_IMPORT_COLUMNS,
  BasketImportColumn,
} from '../../basket-versions/import/basket-import.columns';
import type { ImportColumn } from '../../imports/columns/import-column';

/** Листы файла «Цены и продажи». Значение — ключ в API. */
export enum PricingSheet {
  Prices = 'prices',
  Sales = 'sales',
}

/** Имена листов в файле и шаблоне. */
export const PRICING_SHEET_NAMES: Readonly<Record<PricingSheet, string>> = {
  [PricingSheet.Prices]: 'Цены',
  [PricingSheet.Sales]: 'Продажи',
};

/** Колонки листа «Цены»: одна строка — магазин + SKU. */
export enum PriceColumn {
  StoreCode = 'store_code',
  SapCode = 'sap_code',
  OurPrice = 'our_price',
  OurRegularPrice = 'our_regular_price',
  OurPromoUntil = 'our_promo_until',
}

/** Колонки листа «Продажи»: одна строка — SKU. */
export enum SalesColumn {
  SapCode = 'sap_code',
  SalesVolume = 'sales_volume',
  PurchasePrice = 'purchase_price',
}

const SALES_VOLUME_HEADER = 'Объём продаж';

/** Заголовок и его другие написания — те же, что в файле корзины: одни колонки, одни названия. */
function basketHeader(key: BasketImportColumn) {
  const column = BASKET_IMPORT_COLUMNS.find((item) => item.key === key);
  if (column === undefined) throw new Error(`Unknown basket column ${key}`);
  return {
    header: column.header,
    aliases: column.aliases,
    prefixes: column.prefixes,
  };
}

export const PRICE_COLUMNS: readonly ImportColumn<PriceColumn>[] = [
  {
    key: PriceColumn.StoreCode,
    header: 'Код магазина',
    aliases: ['Магазин', 'Код магазина Korzinka', 'Store code'],
    required: true,
  },
  {
    key: PriceColumn.SapCode,
    ...basketHeader(BasketImportColumn.SapCode),
    required: true,
  },
  {
    key: PriceColumn.OurPrice,
    ...basketHeader(BasketImportColumn.OurPrice),
    required: true,
  },
  {
    key: PriceColumn.OurRegularPrice,
    ...basketHeader(BasketImportColumn.OurRegularPrice),
    required: false,
  },
  {
    key: PriceColumn.OurPromoUntil,
    ...basketHeader(BasketImportColumn.OurPromoUntil),
    required: false,
  },
];

export const SALES_COLUMNS: readonly ImportColumn<SalesColumn>[] = [
  {
    key: SalesColumn.SapCode,
    ...basketHeader(BasketImportColumn.SapCode),
    required: true,
  },
  {
    key: SalesColumn.SalesVolume,
    ...basketHeader(BasketImportColumn.SalesVolume),
    header: SALES_VOLUME_HEADER,
    required: true,
  },
  {
    key: SalesColumn.PurchasePrice,
    ...basketHeader(BasketImportColumn.PurchasePrice),
    required: false,
  },
];

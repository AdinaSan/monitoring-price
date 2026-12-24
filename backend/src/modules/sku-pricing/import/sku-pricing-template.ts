import type { XlsxRow } from '../../../common/xlsx/xlsx.types';
import { MS_PER_DAY } from '../../../common/time/clock';
import {
  type ColumnHelp,
  TEMPLATE_SHEETS,
} from '../../imports/template/import-template';
import {
  PriceColumn,
  PRICING_SHEET_NAMES,
  PricingSheet,
  SalesColumn,
} from './sku-pricing.columns';

export const PRICING_TEMPLATE_FILE_NAME = 'prices-and-sales-template.xlsx';

const PRICES = PRICING_SHEET_NAMES[PricingSheet.Prices];
const SALES = PRICING_SHEET_NAMES[PricingSheet.Sales];

/** Листы шаблона; «Пример…» загрузкой не читаются. */
export const PRICING_TEMPLATE_SHEETS = {
  prices: PRICES,
  sales: SALES,
  pricesExample: `${TEMPLATE_SHEETS.example}. ${PRICES}`,
  salesExample: `${TEMPLATE_SHEETS.example}. ${SALES}`,
  stores: 'Наши магазины',
  help: TEMPLATE_SHEETS.help,
} as const;

export const PRICE_COLUMN_WIDTHS = [16, 20, 22, 26, 32];
export const SALES_COLUMN_WIDTHS = [20, 18, 20];
export const STORES_HEADER: XlsxRow = ['Код магазина', 'Магазин'];
export const STORES_WIDTHS = [16, 44];

/** Код магазина в примере, если в справочнике ещё нет магазинов. */
export const EXAMPLE_STORE_CODE = 'K097';
/** Дней до конца акции в примере. */
const EXAMPLE_PROMO_DAYS = 30;

const SAP_HELP: ColumnHelp = {
  format: 'Текст или число. Код должен быть в справочнике SKU и не в архиве.',
  example: '101010102-00005',
  description: 'Код SAP товара.',
};

export const PRICE_COLUMN_HELP: Readonly<Record<PriceColumn, ColumnHelp>> = {
  [PriceColumn.StoreCode]: {
    format: `Код из списка «${PRICING_TEMPLATE_SHEETS.stores}».`,
    example: EXAMPLE_STORE_CODE,
    description:
      'Магазин Korzinka, в котором действует цена. Пара «магазин + товар» — одна строка.',
  },
  [PriceColumn.SapCode]: SAP_HELP,
  [PriceColumn.OurPrice]: {
    format: 'Целое число больше 0, сум.',
    example: '4790',
    description: 'Цена на полке, в том числе акционная.',
  },
  [PriceColumn.OurRegularPrice]: {
    format: 'Целое число больше 0, сум. Пусто или #N/A — акции нет.',
    example: '5490',
    description:
      'Обычная цена, если сейчас идёт акция. Не ниже цены на полке (иначе предупреждение). Пустая ячейка очищает значение.',
  },
  [PriceColumn.OurPromoUntil]: {
    format:
      'Дата ДД.ММ.ГГГГ или ячейка-дата Excel. Пусто или 31.12.9999 — акции нет.',
    example: '31.12.2026',
    description:
      'Последний день акции включительно. Пустая ячейка очищает значение.',
  },
};

export const SALES_COLUMN_HELP: Readonly<Record<SalesColumn, ColumnHelp>> = {
  [SalesColumn.SapCode]: {
    ...SAP_HELP,
    description: 'Код SAP товара. Один код — одна строка.',
  },
  [SalesColumn.SalesVolume]: {
    format:
      'Число не меньше 0: штуки или кг (весовой товар — до 3 знаков после запятой).',
    example: '70452 или 4499,482',
    description:
      'Объём продаж по всей сети за период — вес товара в индексе. Период укажите в форме загрузки или в заголовке («Объём продаж 12.09 - 22.09»). 0 — товар не влияет на индекс (предупреждение).',
  },
  [SalesColumn.PurchasePrice]: {
    format: 'Число не меньше 0, сум за единицу, до 4 знаков после запятой.',
    example: '4172,5',
    description:
      'Закупочная цена (видят только роли с правом на закуп). 0 или пусто — сохранится пустой. Если колонки нет, прежний закуп не меняется.',
  },
};

export const PRICING_NOTES: readonly string[] = [
  'Один файл на все корзины: цены и продажи берутся отсюда на старте сбора.',
  `Можно заполнить оба листа или только один: «${PRICES}» или «${SALES}». Чего нет в файле, то не меняется и не удаляется.`,
  'Один и тот же файл можно загрузить повторно — лишнего не запишется.',
  'Имена листов не меняйте. Листы «Пример» загрузкой не читаются.',
];

export function priceExampleRows(storeCode: string, now: Date): XlsxRow[] {
  const promoUntil = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) +
      EXAMPLE_PROMO_DAYS * MS_PER_DAY,
  );
  return [
    [storeCode, '101010102-00005', 4_790, 5_490, promoUntil],
    [storeCode, '101099999-00042', 89_990, null, null],
  ];
}

export const SALES_EXAMPLE_ROWS: readonly XlsxRow[] = [
  ['101010102-00005', 70_452, 4_172.5],
  ['101099999-00042', 4_499.482, 71_250],
];

import { MS_PER_DAY } from '../../../common/time/clock';
import type { XlsxRow } from '../../../common/xlsx/xlsx.types';
import type { ColumnHelp } from '../../imports/template/import-template';
import {
  BASKET_IMPORT_COLUMNS,
  BasketImportColumn as C,
} from './basket-import.columns';

/** Лист данных и справочник магазинов шаблона версии корзины. */
export const BASKET_TEMPLATE_SHEETS = {
  data: 'Корзина',
  stores: 'Магазины Korzinka',
} as const;

export const BASKET_TEMPLATE_FILE_NAME = 'basket-version-template.xlsx';

/** Ширина колонок листов данных и примера — по колонкам парсера. */
export const BASKET_TEMPLATE_COLUMN_WIDTHS = [18, 44, 20, 24, 30, 28, 18];
export const STORE_SHEET_HEADER: XlsxRow = [
  'Код магазина',
  'Магазин',
  'Заголовок колонки цены',
  'Заголовок колонки цены без акции',
];
export const STORE_SHEET_WIDTHS = [14, 40, 26, 34];
export const STORE_PRICE_HEADER_PREFIX = 'РЦ';
export const STORE_REGULAR_HEADER_PREFIX = 'Цена без промо';

/** Дней до конца акции в примере: дата всегда после «Действует с» по умолчанию (сегодня). */
const EXAMPLE_PROMO_DAYS = 30;
/** Период продаж в заголовке примера: последние 10 дней перед сегодня. */
const EXAMPLE_SALES_DAYS = 10;
const DAY_MONTH_DIGITS = 2;

/** Что писать в каждой колонке парсера — для листа «Инструкция». */
export const BASKET_COLUMN_HELP: Readonly<Record<C, ColumnHelp>> = {
  [C.SapCode]: {
    format: 'Текст или число. Код должен быть в справочнике SKU и не в архиве.',
    example: '101010102-00005',
    description:
      'Код SAP товара. Один код — одна строка. Нового SKU нет в справочнике — сначала загрузите справочник SKU.',
  },
  [C.Name]: {
    format: 'Текст.',
    example: 'Hydrolife_Вода Eco без газа 1,5л',
    description:
      'Наименование для удобства проверки. Не загружается: название берётся из справочника SKU.',
  },
  [C.OurPrice]: {
    format: 'Целое число больше 0, сум.',
    example: '4790',
    description:
      'Розничная цена Korzinka (РЦ) — цена на полке, в том числе акционная.',
  },
  [C.OurRegularPrice]: {
    format:
      'Целое число больше 0, сум. Пусто или #N/A — нет (акции нет). Не ниже РЦ.',
    example: '5490',
    description:
      'Цена без промо (без РМ): обычная цена, если сейчас действует акция.',
  },
  [C.OurPromoUntil]: {
    format:
      'Дата ДД.ММ.ГГГГ (или ячейка-дата Excel). Пусто или 31.12.9999 — акции нет.',
    example: '31.12.2026',
    description:
      'Последний день акции включительно. Если дата раньше «Действует с» — предупреждение.',
  },
  [C.SalesVolume]: {
    format:
      'Число не меньше 0: штуки или кг (весовой товар — до 3 знаков после запятой).',
    example: '70452 или 4499,482',
    description:
      'Объём продаж за период — вес SKU в PI. Период можно написать в заголовке («Объём продаж 12.09 - 22.09») или указать в форме загрузки. 0 — SKU не влияет на PI (предупреждение).',
  },
  [C.PurchasePrice]: {
    format:
      'Число не меньше 0, сум за штуку или за кг, до 4 знаков после запятой.',
    example: '4172,5',
    description:
      'Закупочная цена (видят только роли с правом на закуп). 0 или пусто — сохранится пустой (предупреждение).',
  },
};

/** Пояснения шаблона корзины после таблицы колонок. */
export const BASKET_NOTES: readonly string[] = [
  'Одна строка — один SKU корзины. Новая версия заменит состав целиком: SKU, которых нет в файле, уйдут из корзины.',
  'Числа — как в Excel: «4 790», «4790», «4499,482». Ошибки формул (#VALUE!, #REF!…) — ошибка строки; #N/A — «нет значения».',
  `Цены магазинов Korzinka (необязательно): колонка с кодом магазина в заголовке — «${STORE_PRICE_HEADER_PREFIX} K097» (цена магазина) и «${STORE_REGULAR_HEADER_PREFIX} K097» (цена без акции). Действующие коды — на листе «${BASKET_TEMPLATE_SHEETS.stores}»; колонки с другими кодами не загружаются.`,
  'Прочие колонки выгрузки upd.xlsx (КМ, бренд, категория, оборот, блоки конкурентов, PI) не загружаются: справочник ведётся загрузкой SKU, PI считает система.',
];

const pad = (value: number) => String(value).padStart(DAY_MONTH_DIGITS, '0');
const dayMonth = (date: Date) =>
  `${pad(date.getUTCDate())}.${pad(date.getUTCMonth() + 1)}`;
const utcDay = (now: Date, days: number) =>
  new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) +
      days * MS_PER_DAY,
  );

/** Заголовок колонки объёма продаж с периодом — как в выгрузке отдела: «Объём продаж 12.09 - 22.09». */
export function salesHeaderWithPeriod(now: Date): string {
  const sales = BASKET_IMPORT_COLUMNS.find((col) => col.key === C.SalesVolume);
  const prefix = sales?.prefixes?.[0] ?? '';
  return `${prefix} ${dayMonth(utcDay(now, -EXAMPLE_SALES_DAYS))} - ${dayMonth(utcDay(now, -1))}`;
}

/** Строки примера по колонкам парсера: штучный товар с акцией, весовой без акции, товар без закупа. */
export function basketExampleRows(now: Date): XlsxRow[] {
  const promoUntil = utcDay(now, EXAMPLE_PROMO_DAYS);
  const rows: readonly Readonly<Record<C, XlsxRow[number]>>[] = [
    {
      [C.SapCode]: '101010102-00005',
      [C.Name]: 'Hydrolife_Вода Eco без газа 1,5л',
      [C.OurPrice]: 4_790,
      [C.OurRegularPrice]: 5_490,
      [C.OurPromoUntil]: promoUntil,
      [C.SalesVolume]: 70_452,
      [C.PurchasePrice]: 4_172.5,
    },
    {
      [C.SapCode]: '101099999-00042',
      [C.Name]: 'Сыр Pure Milky костромской 45% вес',
      [C.OurPrice]: 89_990,
      [C.OurRegularPrice]: null,
      [C.OurPromoUntil]: null,
      [C.SalesVolume]: 4_499.482,
      [C.PurchasePrice]: 71_250,
    },
    {
      [C.SapCode]: '102030405-00017',
      [C.Name]: 'Чай Ahmad Tea чёрный 100 пак.',
      [C.OurPrice]: 39_990,
      [C.OurRegularPrice]: null,
      [C.OurPromoUntil]: null,
      [C.SalesVolume]: 1_204,
      [C.PurchasePrice]: 33_400,
    },
  ];
  return rows.map((row) => BASKET_IMPORT_COLUMNS.map(({ key }) => row[key]));
}

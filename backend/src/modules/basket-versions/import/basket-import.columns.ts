import type { ImportColumn } from '../../imports/columns/import-column';

/**
 * Колонки загрузки версии корзины — по шаблону `docs/upd.xlsx` (Q-03, Q-04), лист «Лист1»:
 * B «Сап код», C «Наименование SKU», G «Розн цена Korzinka», H «Цена без промо Korzinka»,
 * I «Период действия промо (вкл-но)», J «Объём продаж (посл 10дн)», K «Закупочная цена».
 * Остальные колонки шаблона (КМ, бренд, категория, спецификация, оборот, блоки конкурентов)
 * не загружаются — справочник ведётся загрузкой SKU, обороты и PI считает система.
 */
export enum BasketImportColumn {
  SapCode = 'sap_code',
  Name = 'name',
  OurPrice = 'our_price',
  OurRegularPrice = 'our_regular_price',
  OurPromoUntil = 'our_promo_until',
  SalesVolume = 'sales_volume',
  PurchasePrice = 'purchase_price',
}

const C = BasketImportColumn;

export const BASKET_IMPORT_COLUMNS: readonly ImportColumn<BasketImportColumn>[] =
  [
    {
      key: C.SapCode,
      header: 'Сап код',
      aliases: ['Код SAP', 'SAP код', 'SAP', 'Код'],
      required: true,
    },
    {
      key: C.Name,
      header: 'Наименование SKU',
      aliases: ['Наименование', 'Название'],
      required: false,
    },
    {
      key: C.OurPrice,
      header: 'Розн цена Korzinka',
      aliases: [
        'РЦ',
        'Розничная цена Korzinka',
        'Розн цена Корзинка',
        'Цена Korzinka',
        'Розничная цена',
      ],
      required: true,
    },
    {
      key: C.OurRegularPrice,
      header: 'Цена без промо Korzinka',
      aliases: ['Цена без РМ', 'Цена без учёта РМ', 'Цена без промо'],
      required: false,
    },
    {
      key: C.OurPromoUntil,
      header: 'Период действия промо (вкл-но)',
      aliases: ['Срок РМ', 'РМ до', 'Период действия промо', 'Промо до'],
      required: false,
    },
    {
      key: C.SalesVolume,
      header: 'Объём продаж (посл 10дн)',
      prefixes: ['Объём продаж'],
      required: true,
    },
    {
      key: C.PurchasePrice,
      header: 'Закупочная цена',
      aliases: ['Закуп', 'Закупка'],
      required: false,
    },
  ];

import type { XlsxRow } from '../../src/common/xlsx/xlsx.types';
import { FixtureSet } from '../../src/database/seeds/dev/dev-seed.constants';
import { loadDataset } from '../../src/database/seeds/dev/fixtures.loader';

/** Заголовок как в upd.xlsx; период — как в KVI от 04.11.2026 (Q-26). */
export const UPD_HEADER = [
  'КМ',
  'Сап код',
  'Наименование SKU',
  'Бренд',
  'Категория товара (группа товаров)',
  'Спецификация',
  'Розн цена Korzinka',
  'Цена без промо Korzinka',
  'Период действия промо (вкл-но)',
  'Объём продаж 12.09 - 22.09',
  'Закупочная цена',
  'Оборот Korzinka',
  'Конкурента X',
];

const NO_PROMO = new Date(Date.UTC(9999, 11, 31));
const NOT_AVAILABLE = '#N/A';

export interface BasketFileRow {
  code: string | number | null;
  name: string;
  price: number | string | null;
  regular: number | null;
  promoUntil: string | null;
  volume: number | string | null;
  purchase: number | null;
}

/** Строки KVI от 04.11.2026 из фикстуры Excel — как их выгрузил бы SAP по шаблону. */
export function kviFileRows(): BasketFileRow[] {
  return fixtureFileRows(FixtureSet.Kvi);
}

/** Строки версии корзины из фикстуры Excel. */
export function fixtureFileRows(set: FixtureSet): BasketFileRow[] {
  const dataset = loadDataset(set);
  const skus = new Map(dataset.skus.map((sku) => [sku.sap_code, sku]));
  return dataset.items.map((item) => ({
    code: item.sap_code,
    name: skus.get(item.sap_code)?.name ?? item.sap_code,
    price: item.our_price,
    regular: item.our_regular_price,
    promoUntil: item.our_promo_until,
    volume: item.sales_qty,
    purchase: skus.get(item.sap_code)?.purchase_price ?? null,
  }));
}

/** Первая строка First Price, которой нет в KVI (SKU есть в справочнике dev-сида). */
export function firstPriceOnlyRow(): BasketFileRow {
  const kvi = new Set(
    loadDataset(FixtureSet.Kvi).items.map((item) => item.sap_code),
  );
  const dataset = loadDataset(FixtureSet.FirstPrice);
  const item = dataset.items.find((candidate) => !kvi.has(candidate.sap_code));
  if (item === undefined) {
    throw new Error('First Price has no SKU outside KVI');
  }
  return {
    code: item.sap_code,
    name: item.sap_code,
    price: item.our_price,
    regular: null,
    promoUntil: null,
    volume: item.sales_qty,
    purchase: null,
  };
}

/** Строки листа: заголовок upd.xlsx, строка PI конкурента (как строка 3 шаблона), данные. */
export function updSheet(rows: readonly BasketFileRow[]): XlsxRow[] {
  return [
    UPD_HEADER,
    [
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      0.97,
    ],
    ...rows.map((row): XlsxRow => [
      1,
      row.code,
      row.name,
      null,
      null,
      null,
      row.price,
      row.regular ?? NOT_AVAILABLE,
      row.promoUntil === null
        ? NO_PROMO
        : new Date(`${row.promoUntil}T00:00:00Z`),
      row.volume,
      row.purchase,
      null,
      null,
    ]),
  ];
}

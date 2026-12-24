import { ChainKind } from '../../common/enums';
import type { ImportColumn } from '../imports/columns/import-column';

/** Колонки файла конкурентов; ключи совпадают с полями `CompetitorImportValues`. */
export enum CompetitorImportColumn {
  Competitor = 'competitor',
  Kind = 'kind',
  City = 'city',
  Store = 'store',
  Address = 'address',
  OurStore = 'our_store_code',
}

const C = CompetitorImportColumn;

export const COMPETITOR_IMPORT_COLUMNS: readonly ImportColumn<CompetitorImportColumn>[] =
  [
    {
      key: C.Competitor,
      header: 'Конкурент',
      aliases: ['Сеть', 'Название конкурента', 'Raqobatçi', 'Competitor'],
      required: true,
    },
    {
      key: C.Kind,
      header: 'Вид',
      aliases: ['Тип', 'Вид конкурента', 'Tur', 'Type'],
      required: true,
    },
    {
      key: C.City,
      header: 'Город',
      aliases: ['Şahar', 'City'],
      required: true,
    },
    {
      key: C.Store,
      header: 'Маркет',
      aliases: ['Название маркета', 'Филиал', 'Market', 'Store'],
      required: true,
    },
    {
      key: C.Address,
      header: 'Адрес',
      aliases: ['Manzil', 'Address'],
      required: false,
    },
    {
      key: C.OurStore,
      header: 'Наш магазин',
      aliases: ['Код нашего магазина', 'Bizning dökon', 'Our store'],
      required: false,
    },
  ];

/** Вид, как его пишут в файле и показывают в замечаниях. */
export const KIND_LABEL: Readonly<Record<ChainKind, string>> = {
  [ChainKind.Chain]: 'Сеть',
  [ChainKind.Bazaar]: 'Базар',
};

/** Написания вида в файле (нижний регистр) → вид. */
export const KIND_ALIASES: ReadonlyMap<string, ChainKind> = new Map([
  ['сеть', ChainKind.Chain],
  ['tarmoq', ChainKind.Chain],
  ['chain', ChainKind.Chain],
  ['базар', ChainKind.Bazaar],
  ['bozor', ChainKind.Bazaar],
  ['bazaar', ChainKind.Bazaar],
]);

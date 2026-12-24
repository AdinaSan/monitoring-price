import {
  BasketComposition,
  BasketFrequency,
  BasketKind,
  ChainKind,
  SkuSet,
} from '../../../common/enums';
import { BasketStoreOperatorSource } from '../baskets.constants';

/** Примеры для Swagger: реалистичные значения из dev-сида (KVI от 04.11.2026). */
export const BASKET_EXAMPLE = {
  id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5c01',
  versionId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5c02',
  chainId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5c03',
  storeId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5c04',
  owner: {
    id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a00',
    full_name: 'Рустам Саидов',
  },
} as const;

export const BASKET_OPERATOR_EXAMPLE = {
  id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
  full_name: 'Дилноза Юсупова',
} as const;

export const BASKET_SCHEDULE_EXAMPLE = {
  frequency: BasketFrequency.Week,
  start_date: '2026-12-28',
  end_date: '2026-12-30',
  start_weekday: 1,
  collection_days: 3,
  collection_days_default: 3,
  is_active: true,
  updated_at: '2026-12-01T09:00:00.000Z',
} as const;

export const BASKET_RESPONSE_EXAMPLE = {
  id: BASKET_EXAMPLE.id,
  code: 'KVI',
  name: 'KVI',
  kind: BasketKind.Regular,
  composition: BasketComposition.Set,
  set_code: SkuSet.Kvi,
  description: 'Ключевые товары, по которым покупатель сравнивает цены',
  owner: BASKET_EXAMPLE.owner,
  schedule: BASKET_SCHEDULE_EXAMPLE,
  active_version: {
    id: BASKET_EXAMPLE.versionId,
    version: 2,
    valid_from: '2026-11-04',
    sales_period_from: '2026-10-25',
    sales_period_to: '2026-11-03',
    items_count: 346,
  },
  competitors_count: 7,
  stores_count: 7,
  collectable_stores_count: 7,
  uncollected_chains: [],
  operators: [BASKET_OPERATOR_EXAMPLE],
  archived_at: null,
  created_at: '2026-09-01T06:00:00.000Z',
  updated_at: '2026-12-01T09:00:00.000Z',
} as const;

/** Сеть, маркеты которой привязаны, но в конкуренты она не добавлена. */
export const UNCOLLECTED_CHAIN_EXAMPLE = {
  id: '0194a1b2-0000-7000-8000-000500000009',
  name: 'Сеть Б',
  stores_count: 1,
} as const;

export const BASKET_PAGE_EXAMPLE = {
  items: [BASKET_RESPONSE_EXAMPLE],
  meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
} as const;

export const BASKET_COMPETITOR_EXAMPLE = {
  chain_id: BASKET_EXAMPLE.chainId,
  name: 'Makro',
  kind: ChainKind.Chain,
  archived: false,
  stores_bound: 1,
  added_at: '2026-09-01T06:00:00.000Z',
} as const;

export const BASKET_STORE_EXAMPLE = {
  store_id: BASKET_EXAMPLE.storeId,
  name: 'Makro — Ташкент',
  address: null,
  city_name: 'Ташкент',
  chain: {
    id: BASKET_EXAMPLE.chainId,
    name: 'Makro',
    kind: ChainKind.Chain,
    is_competitor: true,
  },
  region: {
    id: '0194a1b2-0000-7000-8000-000000000001',
    name_ru: 'г. Ташкент',
    name_uz: 'Toşkent ş.',
    name_en: 'Tashkent city',
  },
  archived: false,
  operators: [BASKET_OPERATOR_EXAMPLE],
  operator_source: BasketStoreOperatorSource.Basket,
  bound_at: '2026-09-01T06:00:00.000Z',
} as const;

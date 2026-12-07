import {
  AssignmentKind,
  BasketFrequency,
  ChainKind,
  MarketStatus,
  WaveStatus,
} from '../../../common/enums';

/** Примеры для Swagger: волна KVI 2026-W50 (пн 7 дек, срок 3 дня). */
export const WAVE_EXAMPLE = {
  id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5d01',
  basketId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5c01',
  versionId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5c02',
  chainId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5c03',
  storeId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5c04',
  taskId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5d02',
  operatorId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
} as const;

const COUNTS = {
  total: 7,
  not_started: 2,
  in_progress: 1,
  collected: 2,
  rework: 0,
  approved: 1,
  not_collected: 1,
} as const;

export const WAVE_RESPONSE_EXAMPLE = {
  id: WAVE_EXAMPLE.id,
  basket: { id: WAVE_EXAMPLE.basketId, code: 'KVI', name: 'KVI' },
  basket_version: { id: WAVE_EXAMPLE.versionId, version: 2 },
  iso_year: 2026,
  number: 50,
  starts_at: '2026-12-06T19:00:00.000Z',
  ends_at: '2026-12-09T19:00:00.000Z',
  weights_frozen_at: '2026-12-06T19:05:00.000Z',
  status: WaveStatus.Active,
  close_reason: null,
  closed_at: null,
  closed_by: null,
  counts: COUNTS,
  unapproved: 6,
} as const;

export const WAVE_DETAIL_EXAMPLE = {
  ...WAVE_RESPONSE_EXAMPLE,
  competitors: [
    { chain_id: WAVE_EXAMPLE.chainId, name: 'Makro', kind: ChainKind.Chain },
  ],
} as const;

export const WAVE_TASK_EXAMPLE = {
  id: WAVE_EXAMPLE.taskId,
  store: {
    id: WAVE_EXAMPLE.storeId,
    name: 'Makro — Ташкент',
    address: null,
    chain: { id: WAVE_EXAMPLE.chainId, name: 'Makro', kind: ChainKind.Chain },
  },
  region: {
    id: '0194a1b2-0000-7000-8000-000000000001',
    name_ru: 'г. Ташкент',
    name_uz: 'Toshkent sh.',
    name_en: 'Tashkent city',
  },
  operator: { id: WAVE_EXAMPLE.operatorId, full_name: 'Дилноза Юсупова' },
  assignment_kind: AssignmentKind.Permanent,
  status: MarketStatus.NotStarted,
  rows_total: 346,
  rows_marked: 0,
  started_at: null,
  collected_at: null,
  approved_at: null,
  version: 1,
} as const;

export const NEXT_WAVE_EXAMPLE = {
  basket_id: WAVE_EXAMPLE.basketId,
  frequency: BasketFrequency.Week,
  blockers: [],
  due_now: false,
  iso_year: 2026,
  number: 51,
  start_date: '2026-12-14',
  starts_at: '2026-12-13T19:00:00.000Z',
  ends_at: '2026-12-16T19:00:00.000Z',
  collection_days: 3,
} as const;

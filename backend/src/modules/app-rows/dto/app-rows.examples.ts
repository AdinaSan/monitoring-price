import {
  ChainKind,
  MarketStatus,
  PackUnit,
  RowAvailability,
  RowStatus,
  RowWarning,
} from '../../../common/enums';
import { ReturnReason } from '../../review/review.enums';

export const APP_ROWS_IDS = {
  taskId: '0194c2a0-5b1e-7d4a-9a0e-3f5b2c8d1e30',
  waveId: '0194c2a0-1a00-7d4a-9a0e-3f5b2c8d1e01',
  basketId: '0194c2a0-0b00-7d4a-9a0e-3f5b2c8d1e02',
  storeId: '0194c2a0-0c00-7d4a-9a0e-3f5b2c8d1e03',
  rowId: '0194c2a1-7c1e-7d4a-9a0e-3f5b2c8d1e41',
  skuId: '0194c2a0-0d00-7d4a-9a0e-3f5b2c8d1e04',
  categoryId: '0194c2a0-0e00-7d4a-9a0e-3f5b2c8d1e05',
} as const;

export const APP_TASK_EXAMPLE = {
  id: APP_ROWS_IDS.taskId,
  wave: {
    id: APP_ROWS_IDS.waveId,
    number: '2026-W51',
    starts_at: '2026-12-13T19:00:00.000Z',
    ends_at: '2026-12-16T19:00:00.000Z',
  },
  basket: { id: APP_ROWS_IDS.basketId, code: 'KVI', name: 'KVI' },
  store: {
    id: APP_ROWS_IDS.storeId,
    name: 'Makro — Ташкент',
    chain_name: 'Makro',
    kind: ChainKind.Chain,
    address: null,
  },
  status: MarketStatus.InProgress,
  progress: { done: 64, total: 120, attention: 2, rework: 0 },
  lock: {
    is_mine: true,
    locked_by_name: 'Шахзод Рахимов',
    locked_at: '2026-12-14T04:00:00.000Z',
    expires_at: '2026-12-14T07:12:45.000Z',
    last_activity_at: '2026-12-14T04:12:45.000Z',
  },
  assignment: 'permanent',
  action: 'continue',
} as const;

export const APP_ROW_EXAMPLE = {
  id: APP_ROWS_IDS.rowId,
  version: 3,
  category_id: APP_ROWS_IDS.categoryId,
  sku: {
    id: APP_ROWS_IDS.skuId,
    code: '101010102-00005',
    name: 'Молоко Nestle 3,2% 1л',
    pack: { qty: 1, unit: PackUnit.Liter },
    spec: 'Только в бутылке, не тетрапак',
    ean: '4600680000000',
  },
  status: RowStatus.Attention,
  availability: RowAvailability.InStock,
  shelf_price: 145_000,
  regular_price: null,
  is_promo: false,
  comment: null,
  warnings: [RowWarning.PriceDeviation, RowWarning.ExtraZero],
  photo_requested: true,
  previous: {
    shelf_price: 14_500,
    regular_price: 16_900,
    collected_at: '2026-12-07T06:00:00.000Z',
  },
  office_comment: null,
  office_return_reason: null,
  office_comment_author: null,
  office_comment_at: null,
  office_edited: false,
  office_thanks: null,
  editable: true,
};

/** Примеры офисной обратной связи (для описаний полей `AppRow`; в самой строке она есть только при `rework`/`office_checked`). */
export const OFFICE_FEEDBACK_EXAMPLE = {
  return_reason: ReturnReason.Price,
  author: 'Малика Турсунова',
  at: '2026-12-14T09:20:00.000Z',
  thanks: {
    author: 'Малика Турсунова',
    at: '2026-12-14T09:21:00.000Z',
    comment: null,
  },
} as const;

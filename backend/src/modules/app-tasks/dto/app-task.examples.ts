import { ChainKind, MarketStatus } from '../../../common/enums';
import { AppTaskAction, AppTaskAssignment } from '../app-tasks.enums';

/** Id и значения для примеров Swagger Mini App. */
export const APP_TASK_EXAMPLE = {
  id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5b10',
  waveId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5b01',
  basketId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5b02',
  storeId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5b03',
} as const;

const BASE_TASK = {
  wave: {
    id: APP_TASK_EXAMPLE.waveId,
    number: '2026-W51',
    starts_at: '2026-12-13T19:00:00.000Z',
    ends_at: '2026-12-16T19:00:00.000Z',
  },
  basket: { id: APP_TASK_EXAMPLE.basketId, code: 'KVI', name: 'KVI' },
  store: {
    id: APP_TASK_EXAMPLE.storeId,
    name: 'Makro — Ташкент',
    chain_name: 'Makro',
    kind: ChainKind.Chain,
    address: null,
  },
};

/** Мой маркет в работе. */
export const APP_TASK_MINE_EXAMPLE = {
  id: APP_TASK_EXAMPLE.id,
  ...BASE_TASK,
  status: MarketStatus.InProgress,
  progress: { done: 64, total: 120, attention: 3, rework: 0 },
  lock: {
    is_mine: true,
    locked_by_name: null,
    locked_at: '2026-12-14T09:10:00.000Z',
    expires_at: '2026-12-14T12:40:00.000Z',
    last_activity_at: '2026-12-14T09:40:00.000Z',
  },
  assignment: AppTaskAssignment.Permanent,
  action: AppTaskAction.Continue,
};

/** Свободный маркет, взятый другим оператором. */
export const APP_TASK_BUSY_EXAMPLE = {
  id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5b11',
  ...BASE_TASK,
  store: { ...BASE_TASK.store, name: 'Havas — Юнусабад', chain_name: 'Havas' },
  status: MarketStatus.InProgress,
  progress: { done: 12, total: 120, attention: 0, rework: 0 },
  lock: {
    is_mine: false,
    locked_by_name: 'Шахзод Р.',
    locked_at: '2026-12-14T08:00:00.000Z',
    expires_at: '2026-12-14T11:30:00.000Z',
    last_activity_at: '2026-12-14T08:30:00.000Z',
  },
  assignment: AppTaskAssignment.Free,
  action: AppTaskAction.Busy,
};

export const APP_TASK_LIST_EXAMPLE = {
  active_task_id: APP_TASK_EXAMPLE.id,
  assigned: [APP_TASK_MINE_EXAMPLE],
  free: [APP_TASK_BUSY_EXAMPLE],
  lock_duration_minutes: 180,
  lock_reminder_minutes: 15,
};

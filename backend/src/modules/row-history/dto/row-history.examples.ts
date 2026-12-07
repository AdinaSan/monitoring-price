import {
  ChangeSource,
  RowAvailability,
  RowEventAction,
  RowStatus,
  UserRole,
} from '../../../common/enums';

export const ROW_HISTORY_EXAMPLE = {
  rowId: '0194c2a1-7c1e-7d4a-9a0e-3f5b2c8d1e41',
  eventId: '0194c2a1-9e00-7d4a-9a0e-3f5b2c8d1e99',
  actorId: '0194c2a1-1111-7d4a-9a0e-3f5b2c8d1e10',
} as const;

export const ROW_HISTORY_RESPONSE_EXAMPLE = {
  row_id: ROW_HISTORY_EXAMPLE.rowId,
  items: [
    {
      id: ROW_HISTORY_EXAMPLE.eventId,
      created_at: '2026-12-14T06:12:45.000Z',
      action: RowEventAction.Enter,
      source: ChangeSource.MiniApp,
      actor: {
        id: ROW_HISTORY_EXAMPLE.actorId,
        full_name: 'Шахзод Рахимов',
        role: UserRole.Operator,
      },
      old_value: {
        status: RowStatus.NotMarked,
        availability: null,
        shelf_price: null,
      },
      new_value: {
        status: RowStatus.Entered,
        availability: RowAvailability.InStock,
        shelf_price: 14_500,
      },
      comment: null,
      reason: null,
      row_version: 2,
    },
  ],
};

import { z } from 'zod';
import { ReserveMode, StoreRole } from '../../../../common/enums';

export const SetStoreRoleRequestSchema = z
  .object({
    role: z.enum(StoreRole).meta({
      description:
        '`primary` — основной маркет сети в регионе; прежний основной той же сети и региона станет резервным (`missing_only`). `reserve` — резервный.',
      example: StoreRole.Reserve,
    }),
    reserve_mode: z.enum(ReserveMode).optional().meta({
      description:
        'Для `reserve`: `full` — вся корзина каждую волну; `missing_only` — только SKU «нет в наличии» у основного, задание появляется, когда основной собран. По умолчанию `missing_only`. Для `primary` не передаётся.',
      example: ReserveMode.MissingOnly,
    }),
  })
  .refine(
    (value) =>
      value.role === StoreRole.Reserve || value.reserve_mode === undefined,
    {
      error: 'reserve_mode is only for a reserve store',
      path: ['reserve_mode'],
    },
  )
  .meta({
    id: 'SetStoreRoleRequest',
    description:
      'Роль маркета в сети и регионе (ответ 4.1 отдела ценообразования, Q-43).',
  });

export type SetStoreRoleRequest = z.infer<typeof SetStoreRoleRequestSchema>;

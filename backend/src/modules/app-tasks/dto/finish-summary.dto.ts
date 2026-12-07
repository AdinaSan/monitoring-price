import { z } from 'zod';
import { MarketStatus } from '../../../common/enums';

export const FinishSummarySchema = z
  .object({
    task_id: z.uuid().meta({
      description: 'Задание.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    status: z.enum(MarketStatus).meta({
      description: 'Статус маркета после завершения: `collected`.',
      example: MarketStatus.Collected,
    }),
    total: z.int().meta({ description: 'Строк в задании.', example: 100 }),
    marked: z
      .int()
      .meta({ description: 'Отмечено (не `not_marked`).', example: 96 }),
    not_marked: z.int().meta({
      description: 'Не отмечено — офис видит их отдельно.',
      example: 4,
    }),
    warnings: z
      .int()
      .meta({ description: 'Строк с предупреждениями.', example: 2 }),
    photos: z
      .int()
      .meta({ description: 'Фото, привязанных к строкам.', example: 14 }),
    duration_minutes: z.int().nullable().meta({
      description:
        'Сколько длился сбор (от первого взятия до завершения), мин.',
      example: 87,
    }),
  })
  .meta({
    id: 'FinishSummary',
    description:
      'Сводка «Завершить сбор» (макет Summary): маркет «Собрано», блокировка снята, итог уходит в бот.',
  });

export type FinishSummary = z.infer<typeof FinishSummarySchema>;

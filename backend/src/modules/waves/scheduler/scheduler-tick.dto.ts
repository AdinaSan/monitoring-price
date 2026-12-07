import { z } from 'zod';
import { WaveCloseReason } from '../../../common/enums';
import { ErrorCode } from '../../../common/errors/error-code.enum';

const datetime = () => z.iso.datetime({ offset: true });
const WAVE_ID_EXAMPLE = '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5b01';

export const TickCreatedWaveSchema = z
  .object({
    basket_code: z
      .string()
      .meta({ description: 'Код корзины.', example: 'KVI' }),
    wave_id: z
      .uuid()
      .meta({ description: 'Id волны.', example: WAVE_ID_EXAMPLE }),
    iso_year: z
      .int()
      .meta({ description: 'ISO-год недели старта.', example: 2026 }),
    number: z
      .int()
      .meta({ description: 'Номер волны (ISO-неделя старта).', example: 50 }),
    tasks: z
      .int()
      .min(0)
      .meta({ description: 'Создано заданий (маркет × корзина).', example: 7 }),
    rows: z.int().min(0).meta({
      description: 'Создано строк (задания × SKU версии).',
      example: 2422,
    }),
  })
  .meta({
    id: 'SchedulerTickCreatedWave',
    description: 'Волна, созданная тиком.',
  });

export const TickSkippedSchema = z
  .object({
    basket_code: z
      .string()
      .meta({ description: 'Код корзины.', example: 'FIRST_PRICE' }),
    code: z.enum(ErrorCode).meta({
      description:
        'Почему волна не создана: `BASKET_NOTHING_TO_COLLECT` — нет конкурентов или маркетов; `BASKET_NO_ACTIVE_VERSION`, `BASKET_ARCHIVED` — состояние изменилось между планированием и генерацией.',
      example: ErrorCode.BASKET_NOTHING_TO_COLLECT,
    }),
  })
  .meta({
    id: 'SchedulerTickSkipped',
    description: 'Корзина, по которой волна пропущена.',
  });

export const TickClosedWaveSchema = z
  .object({
    wave_id: z
      .uuid()
      .meta({ description: 'Id волны.', example: WAVE_ID_EXAMPLE }),
    reason: z.enum(WaveCloseReason).meta({
      description: 'Причина: у тика всегда `deadline`.',
      example: WaveCloseReason.Deadline,
    }),
    not_collected: z.int().min(0).meta({
      description: 'Заданий «Не начат» → «Не собрано».',
      example: 2,
    }),
    auto_finished: z.int().min(0).meta({
      description:
        'Заданий «В работе» → «Собрано» (автозавершение, оператору уведомление).',
      example: 1,
    }),
  })
  .meta({
    id: 'SchedulerTickClosedWave',
    description: 'Волна, закрытая по сроку.',
  });

export const TickFailureSchema = z
  .object({
    target: z.string().meta({
      description: 'Что не получилось: `basket:<код>` или `wave:<id>`.',
      example: 'basket:KVI',
    }),
    message: z.string().meta({
      description: 'Техническое описание ошибки (для суперадмина).',
      example: 'connection terminated',
    }),
  })
  .meta({ id: 'SchedulerTickFailure', description: 'Сбой части тика.' });

export const SchedulerTickResultSchema = z
  .object({
    at: datetime().meta({
      description: 'Момент тика (часы сервера).',
      example: '2026-12-07T00:05:00.000+05:00',
    }),
    created: z
      .array(TickCreatedWaveSchema)
      .meta({ description: 'Созданные волны.' }),
    skipped: z
      .array(TickSkippedSchema)
      .meta({ description: 'Пропущенные корзины.' }),
    closed: z
      .array(TickClosedWaveSchema)
      .meta({ description: 'Волны, закрытые по сроку.' }),
    failed: z.array(TickFailureSchema).meta({
      description:
        'Сбои. В очереди BullMQ при сбоях задача падает и повторяется с задержкой; уже сделанное не повторяется (идемпотентность).',
    }),
  })
  .meta({
    id: 'SchedulerTickResult',
    description: 'Итог тика планировщика: созданные волны и закрытые по сроку.',
  });

export type SchedulerTickResult = z.infer<typeof SchedulerTickResultSchema>;
export type TickSkipped = z.infer<typeof TickSkippedSchema>;
export type TickFailure = z.infer<typeof TickFailureSchema>;

import { z } from 'zod';
import { WaveStatus } from '../../../common/enums';
import { ISO_WEEK } from '../../../database/schema/constraints';
import { REGION_EXAMPLE } from '../../regions/dto/region.dto';

/** Допустимые ISO-годы в фильтрах (как у `GET /admin/waves`). */
export const ISO_YEAR = { min: 2000, max: 2100 } as const;

const datetime = () => z.iso.datetime({ offset: true });

export const WAVE_WEEK_EXAMPLE = {
  waveId: '019a8d2e-4c10-7f00-8000-000000000051',
  basketId: '019a8d2e-4c10-7f00-8000-0000000000b1',
} as const;

/** Поля выбора недели — для query-схем экранов, где волна выбирается по ISO-неделе. */
export const WeekQueryFields = {
  iso_year: z.coerce
    .number()
    .int()
    .min(ISO_YEAR.min)
    .max(ISO_YEAR.max)
    .optional()
    .meta({
      description:
        'ISO-год недели старта. Передаётся вместе с `number`; оба не заданы — последняя волна.',
      example: 2026,
    }),
  number: z.coerce
    .number()
    .int()
    .min(ISO_WEEK.min)
    .max(ISO_WEEK.max)
    .optional()
    .meta({
      description:
        'Номер волны = ISO-неделя старта (Q-07): волны всех корзин этой недели. Передаётся вместе с `iso_year`.',
      example: 51,
    }),
} as const;

export const RegionFilterField = {
  region_id: z.uuid().optional().meta({
    description:
      'Только этот регион. Регион вне зоны видимости менеджера или утверждающего — 403 `FORBIDDEN` (`details.reason = region_not_allowed`). Не задан — все свои регионы.',
    example: REGION_EXAMPLE.id,
  }),
} as const;

/** Неделя задаётся парой `iso_year` + `number`. */
export function weekPairIsComplete(query: {
  iso_year?: number;
  number?: number;
}): boolean {
  return (query.iso_year === undefined) === (query.number === undefined);
}

export const WaveWeekQuerySchema = z
  .object({
    wave_id: z.uuid().optional().meta({
      description:
        'Одна волна (одна корзина). Нельзя вместе с `iso_year`/`number`. Нет такой волны — 404; у волны нет заданий в своих регионах — 403 `FORBIDDEN`.',
      example: WAVE_WEEK_EXAMPLE.waveId,
    }),
    ...WeekQueryFields,
    ...RegionFilterField,
  })
  .refine(weekPairIsComplete, {
    error: 'iso_year and number go together',
    path: ['number'],
  })
  .refine(
    (query) => query.wave_id === undefined || query.iso_year === undefined,
    {
      error: 'wave_id excludes iso_year and number',
      path: ['wave_id'],
    },
  );

export type WaveWeekQuery = z.infer<typeof WaveWeekQuerySchema>;

export const WeekWaveSchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id волны.', example: WAVE_WEEK_EXAMPLE.waveId }),
    basket: z
      .object({
        id: z.uuid().meta({
          description: 'Id корзины.',
          example: WAVE_WEEK_EXAMPLE.basketId,
        }),
        code: z.string().meta({ description: 'Код корзины.', example: 'KVI' }),
        name: z
          .string()
          .meta({ description: 'Название корзины.', example: 'KVI' }),
      })
      .meta({ description: 'Корзина волны.' }),
    starts_at: datetime().meta({
      description: 'Старт волны.',
      example: '2026-12-13T19:00:00.000Z',
    }),
    ends_at: datetime().meta({
      description:
        'Срок сбора (Q-08): после него неутверждённые маркеты попадают в «Требуют внимания».',
      example: '2026-12-16T19:00:00.000Z',
    }),
    status: z.enum(WaveStatus).meta({
      description:
        '`active` — идёт сбор; `closed` — срок истёк или закрыта досрочно.',
      example: WaveStatus.Active,
    }),
  })
  .meta({
    id: 'WeekWave',
    description: 'Одна волна корзины в выбранной неделе.',
  });

export const WaveWeekSchema = z
  .object({
    iso_year: z.int().meta({
      description:
        'ISO-год недели старта (на стыке лет показывается рядом с номером).',
      example: 2026,
    }),
    number: z.int().min(ISO_WEEK.min).max(ISO_WEEK.max).meta({
      description: 'Номер волны (ISO-неделя старта): «Волна 51».',
      example: 51,
    }),
    starts_at: datetime().nullable().meta({
      description: 'Самый ранний старт среди волн; `null` — волн нет.',
      example: '2026-12-13T19:00:00.000Z',
    }),
    ends_at: datetime().nullable().meta({
      description: 'Самый поздний срок сбора среди волн; `null` — волн нет.',
      example: '2026-12-16T19:00:00.000Z',
    }),
    waves: z.array(WeekWaveSchema).meta({
      description:
        'Волны корзин этой недели, которые видит пользователь (по коду корзины, затем по старту; у одной корзины их может быть несколько). С `wave_id` — одна волна.',
    }),
  })
  .meta({
    id: 'WaveWeek',
    description:
      'Выбранная неделя (Q-07): волны корзин (у корзины их может быть несколько) группируются по ISO-неделе старта.',
  });

export type WaveWeekDto = z.infer<typeof WaveWeekSchema>;

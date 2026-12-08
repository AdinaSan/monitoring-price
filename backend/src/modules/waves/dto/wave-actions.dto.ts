import { z } from 'zod';
import { idListQuery } from '../../../common/dto/id-list.dto';
import { BasketFrequency } from '../../../common/enums';
import { WaveBlocker } from '../planning/wave-planner.service';
import { WaveDetailSchema } from './wave.dto';
import { WAVE_EXAMPLE } from './waves.examples';

const datetime = () => z.iso.datetime({ offset: true });

export const NextWavePreviewSchema = z
  .object({
    basket_id: z
      .uuid()
      .meta({ description: 'Id корзины.', example: WAVE_EXAMPLE.basketId }),
    frequency: z.enum(BasketFrequency).nullable().meta({
      description: 'Частота расписания; `null` — расписания нет.',
      example: BasketFrequency.Week,
    }),
    blockers: z.array(z.enum(WaveBlocker)).meta({
      description:
        'Почему волна не будет создана: `basket_archived`, `schedule_missing`, `schedule_inactive`, `no_active_version`. Пусто — волна будет создана в срок. Нет конкурентов или маркетов — выясняется при генерации (волна пропускается).',
      example: [],
    }),
    due_now: z.boolean().meta({
      description:
        '`true` — волна текущего периода ещё не создана и её срок не истёк: появится на ближайшем тике планировщика.',
      example: false,
    }),
    iso_year: z
      .int()
      .nullable()
      .meta({ description: 'ISO-год недели старта.', example: 2026 }),
    number: z.int().nullable().meta({
      description: 'Номер будущей волны (ISO-неделя старта).',
      example: 51,
    }),
    start_date: z.iso.date().nullable().meta({
      description: 'День старта (Asia/Tashkent).',
      example: '2026-12-14',
    }),
    starts_at: datetime().nullable().meta({
      description: 'Момент старта: 00:00 дня старта.',
      example: '2026-12-13T19:00:00.000Z',
    }),
    ends_at: datetime().nullable().meta({
      description: 'Срок сбора.',
      example: '2026-12-16T19:00:00.000Z',
    }),
    collection_days: z
      .int()
      .nullable()
      .meta({ description: 'Срок сбора, суток.', example: 3 }),
  })
  .meta({
    id: 'NextWavePreview',
    description:
      'Ближайшая волна корзины по текущему расписанию. Даты `null`, если расписания нет. Для `two_weeks` цикл отсчитывается от последней волны корзины.',
  });

export type NextWavePreview = z.infer<typeof NextWavePreviewSchema>;

export const NextWavesQuerySchema = z.object({
  basket_ids: idListQuery(
    'Только эти корзины; не задан — все корзины, включая архивные (у них `blockers` содержит `basket_archived`).',
  ),
});
export type NextWavesQuery = z.infer<typeof NextWavesQuerySchema>;

export const NextWavesResponseSchema = z
  .object({
    items: z.array(NextWavePreviewSchema).meta({
      description:
        'Превью по корзинам, отсортированным по коду; корзины, которых нет, пропускаются.',
    }),
  })
  .meta({
    id: 'NextWavesResponse',
    description:
      'Следующие волны нескольких корзин за один запрос (то же, что `GET /admin/baskets/{id}/next-wave`, по каждой корзине).',
  });
export type NextWavesResponse = z.infer<typeof NextWavesResponseSchema>;

export const GenerateWaveResultSchema = z
  .object({
    created: z.boolean().meta({
      description:
        '`true` — волна создана сейчас; `false` — волна этой ISO-недели у корзины уже была, возвращена она (повтор безопасен).',
      example: true,
    }),
    wave: WaveDetailSchema,
  })
  .meta({
    id: 'GenerateWaveResult',
    description: 'Результат ручного создания волны.',
  });

export type GenerateWaveResult = z.infer<typeof GenerateWaveResultSchema>;

export const CloseWaveResultSchema = z
  .object({
    not_collected: z
      .int()
      .min(0)
      .meta({ description: 'Заданий «Не начат» → «Не собрано».', example: 2 }),
    auto_finished: z.int().min(0).meta({
      description:
        'Заданий «В работе» → «Собрано» (автозавершение; операторам уведомление).',
      example: 1,
    }),
    wave: WaveDetailSchema,
  })
  .meta({
    id: 'CloseWaveResult',
    description:
      'Волна закрыта досрочно. `wave.unapproved` — сколько маркетов ещё не утверждено (предупреждение).',
  });

export type CloseWaveResult = z.infer<typeof CloseWaveResultSchema>;

import { z } from 'zod';
import { paginatedResponseSchema } from '../../../common/dto/pagination.dto';
import {
  ChainKind,
  MarketStatus,
  WaveCloseReason,
  WaveStatus,
} from '../../../common/enums';
import { UserRefSchema } from '../../baskets/dto/basket.dto';
import { WAVE_EXAMPLE } from './waves.examples';

const datetime = () => z.iso.datetime({ offset: true });
const counter = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

export const WaveStatusCountsSchema = z
  .object({
    total: counter('Всего заданий (маркет × корзина) в зоне видимости.', 7),
    not_started: counter('«Не начат».', 2),
    in_progress: counter('«В работе».', 1),
    collected: counter('«Собрано».', 2),
    rework: counter('«На доработке».', 0),
    approved: counter('«Утверждено» — идут в экспорт и PI.', 1),
    not_collected: counter(
      '«Не собрано» — срок истёк, маркет никто не взял (Q-08).',
      1,
    ),
  })
  .meta({
    id: 'WaveStatusCounts',
    description:
      'Сколько заданий волны в каждом статусе маркета. Менеджер и утверждающий видят только свои регионы.',
  });

export type WaveStatusCounts = z.infer<typeof WaveStatusCountsSchema>;

export const WaveSchema = z
  .object({
    id: z.uuid().meta({ description: 'Id волны.', example: WAVE_EXAMPLE.id }),
    basket: z
      .object({
        id: z
          .uuid()
          .meta({ description: 'Id корзины.', example: WAVE_EXAMPLE.basketId }),
        code: z.string().meta({ description: 'Код корзины.', example: 'KVI' }),
        name: z
          .string()
          .meta({ description: 'Название корзины.', example: 'KVI' }),
      })
      .meta({ description: 'Корзина волны.' }),
    basket_version: z
      .object({
        id: z
          .uuid()
          .meta({ description: 'Id версии.', example: WAVE_EXAMPLE.versionId }),
        version: z
          .int()
          .positive()
          .meta({ description: 'Номер версии.', example: 2 }),
      })
      .meta({
        description:
          'Версия корзины, зафиксированная на старте: состав строк и веса SKU (объём продаж) волны.',
      }),
    iso_year: z.int().meta({
      description:
        'ISO-год недели старта (на стыке лет показывается рядом с номером).',
      example: 2026,
    }),
    number: z.int().min(1).max(53).meta({
      description:
        'Номер волны = ISO-неделя даты старта (Q-07): «Волна 50 · 7–9 дек 2026». Волны разных корзин группируются по нему.',
      example: 50,
    }),
    starts_at: datetime().meta({
      description:
        'Старт (00:00 дня старта по Asia/Tashkent; у ручной волны — момент создания).',
      example: '2026-12-06T19:00:00.000Z',
    }),
    ends_at: datetime().meta({
      description:
        'Срок сбора (Q-08): после него «Не начат» → «Не собрано», «В работе» → «Собрано».',
      example: '2026-12-09T19:00:00.000Z',
    }),
    weights_frozen_at: datetime().meta({
      description:
        'Когда зафиксированы веса SKU и список конкурентов (момент создания волны).',
      example: '2026-12-06T19:05:00.000Z',
    }),
    status: z.enum(WaveStatus).meta({
      description:
        '`active` — идёт сбор; `closed` — закрыта по сроку или досрочно (проверка и утверждение продолжаются).',
      example: WaveStatus.Active,
    }),
    close_reason: z.enum(WaveCloseReason).nullable().meta({
      description:
        '`deadline` — по сроку, `manual` — досрочно менеджером; `null` — активна.',
      example: null,
    }),
    closed_at: datetime()
      .nullable()
      .meta({ description: 'Когда закрыта; `null` — активна.', example: null }),
    closed_by: UserRefSchema.nullable().meta({
      description:
        'Кто закрыл досрочно; `null` — активна или закрыта по сроку.',
    }),
    counts: WaveStatusCountsSchema,
    unapproved: z.int().min(0).meta({
      description:
        'Маркетов без статуса «Утверждено» — предупреждение на дашборде после срока (Q-08): в экспорт и PI идёт только утверждённое.',
      example: 6,
    }),
  })
  .meta({ id: 'Wave', description: 'Волна сбора по корзине (ТЗ §3).' });

export type Wave = z.infer<typeof WaveSchema>;

export const WavePageSchema = paginatedResponseSchema(WaveSchema, 'WavePage');

export const WaveCompetitorSchema = z
  .object({
    chain_id: z
      .uuid()
      .meta({ description: 'Id сети.', example: WAVE_EXAMPLE.chainId }),
    name: z.string().meta({ description: 'Сеть.', example: 'Makro' }),
    kind: z.enum(ChainKind).meta({
      description: '`chain` — сеть, `bazaar` — базар.',
      example: ChainKind.Chain,
    }),
  })
  .meta({
    id: 'WaveCompetitor',
    description: 'Конкурент, зафиксированный в волне.',
  });

export const WaveDetailSchema = WaveSchema.extend({
  competitors: z.array(WaveCompetitorSchema).meta({
    description:
      'Конкуренты на момент старта; последующие правки корзины волну не меняют (ТЗ §7, правило 5).',
  }),
}).meta({ id: 'WaveDetail', description: 'Карточка волны.' });

export type WaveDetail = z.infer<typeof WaveDetailSchema>;

export const MarketStatusSchema = z.enum(MarketStatus).meta({
  description:
    'Статус маркета в волне (ТЗ §7): `not_started` — назначен, никто не взял; `in_progress` — оператор взял, маркет заблокирован; `collected` — сбор завершён; `rework` — есть строки на доработке; `approved` — утверждён; `not_collected` — срок волны истёк, маркет не взяли (Q-08).',
  example: MarketStatus.NotStarted,
});

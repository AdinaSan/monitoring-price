import { z } from 'zod';
import { MarketStatus, RowStatus, RowWarning } from '../../../common/enums';
import {
  WaveWeekQuerySchema,
  WaveWeekSchema,
} from '../../wave-weeks/dto/wave-week.dto';
import { booleanQuery } from '../../locations/shared/location-schemas';
import { MarketAttentionKind } from '../domain/market-attention';
import {
  BasketRefSchema,
  countOf,
  DASHBOARD_EXAMPLE,
  PersonRefSchema,
  StoreRefSchema,
} from './dashboard-common.dto';

/** Сколько строк и маркетов «Требуют внимания» отдаём за раз. */
export const ATTENTION_LIMIT = { default: 20, max: 100 } as const;

export const DashboardAttentionQuerySchema = WaveWeekQuerySchema.safeExtend({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(ATTENTION_LIMIT.max)
    .default(ATTENTION_LIMIT.default)
    .meta({
      description: `Сколько строк и сколько маркетов вернуть (по отдельности): 1–${String(ATTENTION_LIMIT.max)}, по умолчанию ${String(ATTENTION_LIMIT.default)}. Полные счётчики — в \`total\`.`,
      example: ATTENTION_LIMIT.default,
    }),
  current: booleanQuery(
    '`true` — по всем сборам, где сейчас есть работа (как `GET /admin/dashboard/now`), а не по одной неделе. Нельзя вместе с `wave_id` и `iso_year`/`number`; `wave` в ответе — `null`.',
  ),
}).refine(
  (query) =>
    query.current !== true ||
    (query.wave_id === undefined && query.iso_year === undefined),
  {
    error: 'current excludes wave_id, iso_year and number',
    path: ['current'],
  },
);

export type DashboardAttentionQuery = z.infer<
  typeof DashboardAttentionQuerySchema
>;

export const AttentionRowSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Строка — для `POST /admin/rows/{id}/accept` и `/return`.',
      example: DASHBOARD_EXAMPLE.rowId,
    }),
    version: z.int().positive().meta({
      description: 'Версия строки для действий «Принять» / «Вернуть».',
      example: 3,
    }),
    task_id: z.uuid().meta({
      description: 'Задание (маркет × корзина).',
      example: DASHBOARD_EXAMPLE.taskId,
    }),
    wave_id: z.uuid().meta({
      description: 'Волна задания — для ссылки на маркет в «Проверке».',
      example: DASHBOARD_EXAMPLE.waveId,
    }),
    region_id: z.uuid().meta({
      description: 'Регион маркета.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    status: z.enum(RowStatus).meta({
      description: 'Статус строки — здесь всегда `attention`.',
      example: RowStatus.Attention,
    }),
    warnings: z.array(z.enum(RowWarning)).meta({
      description:
        'Предупреждения: `price_deviation` — отличие от прошлой цены больше порога (тег «Внимание»); `extra_zero` — похоже на лишний ноль, `our_price_gap` — в 2+ раза от цены Korzinka (тег «Ошибка ввода»).',
      example: [RowWarning.PriceDeviation],
    }),
    sku: z
      .object({
        id: z.uuid().meta({
          description: 'Id SKU.',
          example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
        }),
        code: z
          .string()
          .meta({ description: 'Код SAP.', example: '101010102-00005' }),
        name: z
          .string()
          .meta({ description: 'Название.', example: 'Сахар-песок 1 кг' }),
      })
      .meta({ description: 'SKU строки.' }),
    store: StoreRefSchema,
    operator: PersonRefSchema.nullable().meta({
      description: 'Кто внёс цену; `null` — неизвестно.',
    }),
    shelf_price: z.int().positive().nullable().meta({
      description: 'Цена на полке, сум за упаковку.',
      example: 17_900,
    }),
    previous_price: z.int().positive().nullable().meta({
      description:
        'Прошлая проверенная цена SKU в этом маркете, сум (как в проверке); `null` — нет.',
      example: 13_500,
    }),
    deviation_percent: z.number().nullable().meta({
      description: 'Отклонение от прошлой цены, % с одним знаком: «+33 %».',
      example: 32.6,
    }),
    entered_at: z.iso.datetime({ offset: true }).nullable().meta({
      description: 'Когда оператор внёс цену.',
      example: '2026-12-15T06:31:00.000Z',
    }),
  })
  .meta({
    id: 'DashboardAttentionRow',
    description: 'Строка, ждущая решения офиса.',
  });

export const AttentionMarketSchema = z
  .object({
    task_id: z
      .uuid()
      .meta({ description: 'Задание.', example: DASHBOARD_EXAMPLE.taskId }),
    version: z.int().positive().meta({
      description:
        'Версия задания (для передачи на утверждение и утверждения).',
      example: 4,
    }),
    status: z.enum(MarketStatus).meta({
      description: 'Статус маркета в волне.',
      example: MarketStatus.Rework,
    }),
    kinds: z
      .array(z.enum(MarketAttentionKind))
      .min(1)
      .meta({
        description:
          'Причины: `overdue` — срок волны прошёл, маркет не утверждён (Q-08); `not_collected` — срок прошёл, маркет никто не взял; `rework` — есть строки на доработке; `stuck` — «В работе», но маркет сейчас никто не держит (освобождён или истёк, сбор не завершён).',
        example: [MarketAttentionKind.Rework],
      }),
    store: StoreRefSchema,
    basket: BasketRefSchema,
    region_id: z.uuid().meta({
      description: 'Регион маркета.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    operator: PersonRefSchema.nullable().meta({
      description: 'Назначенный оператор; `null` — свободный маркет.',
    }),
    wave_id: z.uuid().meta({
      description:
        'Волна задания. У корзины в одной неделе может быть несколько волн, поэтому один маркет с одной корзиной может встретиться в списке дважды.',
      example: DASHBOARD_EXAMPLE.waveId,
    }),
    wave_starts_at: z.iso.datetime({ offset: true }).meta({
      description:
        'Старт волны: вместе с `wave_ends_at` — период сбора, по нему различают волны одной корзины.',
      example: '2026-12-13T19:00:00.000Z',
    }),
    wave_ends_at: z.iso.datetime({ offset: true }).meta({
      description: 'Срок сбора волны.',
      example: '2026-12-16T19:00:00.000Z',
    }),
  })
  .meta({
    id: 'DashboardAttentionMarket',
    description: 'Маркет, требующий внимания.',
  });

export const DashboardAttentionSchema = z
  .object({
    wave: WaveWeekSchema.nullable().meta({
      description:
        'Выбранная волна; `null` — волн нет или запрошено `current=true`.',
    }),
    rows: z
      .object({
        total: countOf('Всего строк «Внимание».', 3),
        items: z.array(AttentionRowSchema).meta({
          description: 'Первые `limit` строк, новые первыми.',
        }),
      })
      .meta({ description: 'Строки со статусом «Внимание».' }),
    markets: z
      .object({
        total: countOf('Всего маркетов, требующих внимания.', 2),
        by_kind: z
          .object({
            overdue: countOf('Просрочены.', 1),
            not_collected: countOf('Не собраны.', 0),
            rework: countOf('На доработке.', 1),
            stuck: countOf('Брошены «В работе».', 0),
          })
          .meta({ description: 'Сколько маркетов по каждой причине.' }),
        items: z.array(AttentionMarketSchema).meta({
          description:
            'Первые `limit` маркетов: сначала просроченные, затем «Не собрано», доработка, брошенные; внутри — по сети и маркету.',
        }),
      })
      .meta({ description: 'Маркеты, требующие внимания.' }),
  })
  .meta({
    id: 'DashboardAttention',
    description:
      '«Требуют внимания»: строки с предупреждениями и проблемные маркеты.',
  });

export type DashboardAttention = z.infer<typeof DashboardAttentionSchema>;

import { z } from 'zod';
import { paginatedResponseSchema } from '../../../common/dto/pagination.dto';
import { AssignmentKind, MarketStatus } from '../../../common/enums';
import {
  BasketRefSchema,
  DASHBOARD_EXAMPLE,
  StoreRefSchema,
} from '../../dashboard/dto/dashboard-common.dto';
import {
  WaveWeekSchema,
  WeekQueryFields,
  weekPairIsComplete,
} from '../../wave-weeks/dto/wave-week.dto';
import { OperatorSchema } from './operator.dto';

const datetime = () => z.iso.datetime({ offset: true });

export const CurrentMarketSchema = z
  .object({
    task_id: z.uuid().meta({
      description:
        'Задание — для «Снять блокировку» (`POST /admin/tasks/{id}/unlock`).',
      example: DASHBOARD_EXAMPLE.taskId,
    }),
    store: StoreRefSchema,
    basket: BasketRefSchema,
    locked_at: datetime().meta({
      description: 'Когда взял маркет.',
      example: '2026-12-15T05:10:00.000Z',
    }),
    expires_at: datetime().meta({
      description: 'Автоосвобождение без активности.',
      example: '2026-12-15T09:30:00.000Z',
    }),
  })
  .meta({
    id: 'OperatorCurrentMarket',
    description:
      'Маркет, который оператор держит сейчас: «В маркете · Сеть Б · Юнусабад».',
  });

export const OperatorActivitySchema = z
  .object({
    current_market: CurrentMarketSchema.nullable().meta({
      description:
        'Маркет под активной блокировкой оператора; `null` — «Не в сети» (или «Неактивен» при `status = disabled`).',
    }),
    wave: z
      .object({
        iso_year: z.int().meta({ description: 'ISO-год.', example: 2026 }),
        number: z.int().meta({ description: 'Номер волны.', example: 51 }),
      })
      .nullable()
      .meta({
        description:
          'Волна (ISO-неделя), за которую посчитаны колонки: последняя волна в регионах пользователя; `null` — волн ещё нет.',
      }),
    markets: z.int().min(0).meta({
      description:
        '«Маркетов за волну»: задания волны, назначенные оператору, собранные им или взятые им хотя бы раз.',
      example: 5,
    }),
    rows_checked: z.int().min(0).meta({
      description: 'Строк, отмеченных оператором в этой волне.',
      example: 180,
    }),
    warning_share_percent: z.number().min(0).max(100).nullable().meta({
      description:
        '«Доля предупреждений»: строки с предупреждениями среди отмеченных им в волне, % (один знак); `null` — строк нет («—»).',
      example: 4,
    }),
  })
  .meta({
    id: 'OperatorActivity',
    description:
      'Работа оператора: где он сейчас и как прошла последняя волна.',
  });

export type OperatorActivity = z.infer<typeof OperatorActivitySchema>;

export const OperatorListItemSchema = OperatorSchema.extend({
  activity: OperatorActivitySchema,
}).meta({
  id: 'OperatorListItem',
  description:
    'Оператор в списке: карточка и колонки «Статус», «Маркетов за волну», «Доля предупреждений».',
});

export type OperatorListItem = z.infer<typeof OperatorListItemSchema>;

export const OperatorListPageSchema = paginatedResponseSchema(
  OperatorListItemSchema,
  'OperatorListPage',
);

export const OperatorMarketsQuerySchema = z
  .object({ ...WeekQueryFields })
  .refine(weekPairIsComplete, {
    error: 'iso_year and number go together',
    path: ['number'],
  });

export type OperatorMarketsQuery = z.infer<typeof OperatorMarketsQuerySchema>;

export const OperatorMarketSchema = z
  .object({
    task_id: z
      .uuid()
      .meta({ description: 'Задание.', example: DASHBOARD_EXAMPLE.taskId }),
    wave_id: z.uuid().meta({
      description:
        'Сбор (волна) задания — вместе с `task_id` открывает этот маркет в «Проверке».',
      example: DASHBOARD_EXAMPLE.waveId,
    }),
    store: StoreRefSchema,
    basket: BasketRefSchema,
    region_id: z.uuid().meta({
      description: 'Регион маркета.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    status: z.enum(MarketStatus).meta({
      description: 'Статус маркета в волне.',
      example: MarketStatus.InProgress,
    }),
    assigned: z.boolean().meta({
      description: 'Маркет сейчас назначен этому оператору.',
      example: true,
    }),
    assignment_kind: z.enum(AssignmentKind).nullable().meta({
      description:
        'Как назначен: `permanent`, `basket`, `one_time`, `self_picked`; `null` — не назначен ему (собирал или брал маркет, но назначение снято).',
      example: AssignmentKind.Permanent,
    }),
    rows_total: z
      .int()
      .min(0)
      .meta({ description: 'Строк в задании.', example: 40 }),
    rows_marked: z
      .int()
      .min(0)
      .meta({ description: 'Отмечено (кем угодно).', example: 36 }),
  })
  .meta({ id: 'OperatorMarket', description: 'Маркет оператора в волне.' });

export const OperatorMarketsSchema = z
  .object({
    wave: WaveWeekSchema.nullable().meta({
      description: 'Волна (ISO-неделя); `null` — волн нет.',
    }),
    current_market: CurrentMarketSchema.nullable().meta({
      description:
        'Где оператор сейчас («Статус» в профиле); `null` — не в маркете.',
    }),
    items: z.array(OperatorMarketSchema).meta({
      description:
        '«Маркеты за волну»: назначенные оператору, собранные им или взятые им хотя бы раз — по сети и маркету.',
    }),
  })
  .meta({ id: 'OperatorMarkets', description: 'Маркеты оператора в волне.' });

export type OperatorMarkets = z.infer<typeof OperatorMarketsSchema>;
export type CurrentMarket = z.infer<typeof CurrentMarketSchema>;

import { z } from 'zod';
import { WaveStatus } from '../../../common/enums';
import { RegionFilterField } from '../../wave-weeks/dto/wave-week.dto';
import { WaveStatusCountsSchema } from '../../waves/dto/wave.dto';
import {
  BasketRefSchema,
  countOf,
  DASHBOARD_EXAMPLE,
} from './dashboard-common.dto';

const datetime = () => z.iso.datetime({ offset: true });

export const DashboardNowQuerySchema = z.object({ ...RegionFilterField });

export type DashboardNowQuery = z.infer<typeof DashboardNowQuerySchema>;

export const NowTargetSchema = z
  .object({
    wave_id: z.uuid().meta({
      description: 'Сбор, который нужно открыть в «Проверке».',
      example: DASHBOARD_EXAMPLE.waveId,
    }),
    task_id: z.uuid().meta({
      description: 'Задание (маркет в этом сборе).',
      example: DASHBOARD_EXAMPLE.taskId,
    }),
  })
  .meta({
    id: 'DashboardNowTarget',
    description:
      'Куда ведёт кнопка плитки: `/review?wave=<wave_id>&market=<task_id>`.',
  });

const firstOf = (description: string) =>
  NowTargetSchema.nullable().meta({ description });

const ORDER =
  'Порядок: ближайший срок сбора, затем корзина, сеть и маркет; `null` — таких маркетов нет.';

export const NowCollectionSchema = z
  .object({
    wave_id: z.uuid().meta({
      description: 'Id сбора.',
      example: DASHBOARD_EXAMPLE.waveId,
    }),
    basket: BasketRefSchema,
    starts_at: datetime().meta({
      description: 'Старт сбора.',
      example: '2026-12-20T19:00:00.000Z',
    }),
    ends_at: datetime().meta({
      description:
        'Срок сбора: полночь после последнего дня (Asia/Tashkent). Вместе с `starts_at` различает сборы одной корзины.',
      example: '2026-12-23T19:00:00.000Z',
    }),
    status: z.enum(WaveStatus).meta({
      description:
        '`active` — сбор идёт; `closed` — закрыт по сроку или досрочно, но в нём ещё есть незавершённые маркеты.',
      example: WaveStatus.Active,
    }),
    days_left: z.int().min(0).nullable().meta({
      description:
        'Дней до последнего дня сбора по Asia/Tashkent: 0 — последний день сегодня. `null` — срок прошёл или сбор закрыт досрочно (`status = closed`, а `ends_at` ещё впереди).',
      example: 0,
    }),
    tasks: WaveStatusCountsSchema.describe(
      'Маркеты сбора в регионах пользователя по статусам. Собрано операторами = `collected` + `approved`.',
    ),
  })
  .meta({
    id: 'DashboardNowCollection',
    description: 'Один сбор корзины, по которому сейчас есть работа.',
  });

export const DashboardNowSchema = z
  .object({
    server_time: datetime().meta({
      description: 'Время сервера, от которого посчитаны сроки.',
      example: '2026-12-23T07:00:00.000Z',
    }),
    region_id: z.uuid().nullable().meta({
      description: 'Выбранный регион; `null` — все регионы пользователя.',
      example: null,
    }),
    to_review: z
      .object({
        tasks: countOf(
          'Маркеты в статусе `collected`, ещё не переданные на утверждение (`sent_to_approval_at = null`).',
          3,
        ),
        first: firstOf(`Первый маркет, который ждёт проверки. ${ORDER}`),
      })
      .meta({
        description: '«Ждут проверки»: работа менеджера (`review.edit`).',
      }),
    to_approve: z
      .object({
        tasks: countOf(
          'Маркеты, переданные на утверждение (`sent_to_approval_at` заполнен) и ещё не `approved`. Правило четырёх глаз на число не влияет.',
          1,
        ),
        first: firstOf(`Первый маркет, который ждёт утверждения. ${ORDER}`),
      })
      .meta({
        description:
          '«Ждут утверждения»: работа утверждающего (`review.approve`).',
      }),
    attention: z
      .object({
        rows: countOf(
          'Строки со статусом `attention`: предупреждение при вводе, офис ещё не принял и не вернул строку. Маркет в любом статусе.',
          6,
        ),
        tasks: countOf('В скольких маркетах есть такие строки.', 2),
        first: firstOf(
          `Первый маркет с такими строками: сначала ждущие проверки, затем остальные. ${ORDER}`,
        ),
      })
      .meta({ description: '«Требуют внимания»: строки с замечанием.' }),
    collecting: z
      .object({
        tasks: countOf(
          'Маркеты, которые операторы не закончили: `not_started` + `in_progress` + `rework`.',
          5,
        ),
        not_started: countOf('Из них `not_started`: никто не начал.', 1),
        in_progress: countOf('Из них `in_progress`: оператор собирает.', 3),
        rework: countOf('Из них `rework`: возвращены оператору.', 1),
        due_today: countOf(
          'Из них в сборах, последний день которых сегодня (`days_left = 0`).',
          4,
        ),
        overdue: countOf(
          'Из них в сборах, срок которых прошёл или которые закрыты (`days_left = null`).',
          0,
        ),
        first: firstOf(
          `Первый незаконченный маркет: сначала не начатые, затем на доработке и в работе. ${ORDER}`,
        ),
      })
      .meta({ description: '«Ещё собирают».' }),
    collections: z.array(NowCollectionSchema).meta({
      description:
        'Сборы: все идущие и закрытые, где остались незавершённые маркеты. Ближайший срок первым. У одной корзины может быть несколько сборов. Пустой список — сейчас сборов нет.',
    }),
  })
  .meta({
    id: 'DashboardNow',
    description: 'Что нужно сделать сегодня и как идут сборы.',
  });

export type DashboardNow = z.infer<typeof DashboardNowSchema>;

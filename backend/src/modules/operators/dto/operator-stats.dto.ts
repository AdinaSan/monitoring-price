import { z } from 'zod';
import { MS_PER_DAY } from '../../../common/time/clock';
import { StoreRefSchema } from '../../dashboard/dto/dashboard-common.dto';
import { StatsGroupBy } from '../domain/operator-stats';

/** Самый длинный период статистики, дней (год с запасом на високосный). */
export const MAX_STATS_DAYS = 366;
/** Сколько маркетов показывать в «Где собирал». */
export const STATS_STORES_LIMIT = 10;
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

const isoDate = () => z.iso.date();
const count = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

export const OperatorStatsQuerySchema = z
  .object({
    from: isoDate().meta({
      description:
        'Первый день периода (Asia/Tashkent), включительно. Пресеты макета: волна, месяц, 3 месяца, свой период.',
      example: '2026-10-01',
    }),
    to: isoDate().meta({
      description: `Последний день периода, включительно; не раньше \`from\`, период — до ${String(MAX_STATS_DAYS)} дней.`,
      example: '2026-10-31',
    }),
    group_by: z.enum(StatsGroupBy).default(StatsGroupBy.Day).meta({
      description:
        'Столбцы графиков: `day` — по дням (период «Волна»), `week` — по ISO-неделям = номерам волн (период «Месяц»), `month` — по месяцам («3 месяца»).',
      example: StatsGroupBy.Week,
    }),
  })
  .refine((query) => query.from <= query.to, {
    error: 'from must not be after to',
    path: ['to'],
  })
  .refine(
    (query) =>
      (Date.parse(query.to) - Date.parse(query.from)) / MS_PER_DAY <
      MAX_STATS_DAYS,
    {
      error: `Period is longer than ${String(MAX_STATS_DAYS)} days`,
      path: ['to'],
    },
  );

export type OperatorStatsQuery = z.infer<typeof OperatorStatsQuerySchema>;

const totalsShape = {
  visits: count(
    'Визитов: сколько раз оператор брал маркет (блокировка) в периоде.',
    27,
  ),
  visit_minutes_total: count(
    'Время в маркетах, минут: от взятия маркета до последней активности в нём (простой до автоосвобождения не считается).',
    3_024,
  ),
  visit_minutes_avg: z.int().min(0).nullable().meta({
    description: '«В среднем на визит», минут (целое); `null` — визитов нет.',
    example: 112,
  }),
  rows_checked: count('«Проверено SKU»: строк, отмеченных оператором.', 2_270),
  rows_with_warnings: count('Из них с предупреждениями.', 68),
  warning_share_percent: z.number().min(0).max(100).nullable().meta({
    description: '«Доля предупреждений», % (один знак); `null` — строк нет.',
    example: 3,
  }),
};

export const StatsTotalsSchema = z
  .object(totalsShape)
  .meta({ id: 'OperatorStatsTotals', description: 'Итоги за период.' });

export const StatsBucketSchema = z
  .object({
    from: isoDate().meta({
      description: 'Первый день столбца.',
      example: '2026-10-05',
    }),
    to: isoDate().meta({
      description: 'Последний день столбца (обрезан границами периода).',
      example: '2026-10-11',
    }),
    iso_week: z.int().min(1).max(53).nullable().meta({
      description:
        'Для `group_by = week` — номер ISO-недели (= номер волны, «W41»); иначе `null`.',
      example: 41,
    }),
    ...totalsShape,
  })
  .meta({ id: 'OperatorStatsBucket', description: 'Столбец графиков.' });

export const StatsStoreSchema = z
  .object({
    store: StoreRefSchema,
    visits: count('Визитов в маркет.', 9),
    visit_minutes_total: count('Минут в маркете.', 990),
  })
  .meta({
    id: 'OperatorStatsStore',
    description: '«Где собирал»: маркет и визиты.',
  });

export const OperatorStatsSchema = z
  .object({
    from: isoDate().meta({
      description: 'Начало периода.',
      example: '2026-10-01',
    }),
    to: isoDate().meta({
      description: 'Конец периода.',
      example: '2026-10-31',
    }),
    group_by: z.enum(StatsGroupBy).meta({ description: 'Шаг столбцов.' }),
    totals: StatsTotalsSchema,
    previous: StatsTotalsSchema.extend({
      from: isoDate().meta({
        description: 'Начало прошлого периода.',
        example: '2026-08-31',
      }),
      to: isoDate().meta({
        description: 'Конец прошлого периода.',
        example: '2026-09-30',
      }),
    }).meta({
      description:
        'Такой же по длине период прямо перед выбранным — для «+4 к прошлому периоду».',
    }),
    buckets: z.array(StatsBucketSchema).meta({
      description: 'Столбцы по порядку; пустые тоже есть (нули).',
    }),
    stores: z.array(StatsStoreSchema).meta({
      description: `«Где собирал»: до ${String(STATS_STORES_LIMIT)} маркетов с наибольшим числом визитов.`,
    }),
  })
  .meta({
    id: 'OperatorStats',
    description: 'Статистика оператора за период (Asia/Tashkent).',
  });

export type OperatorStats = z.infer<typeof OperatorStatsSchema>;
export type StatsTotals = z.infer<typeof StatsTotalsSchema>;
export type StatsBucket = z.infer<typeof StatsBucketSchema>;

export const OperatorCalendarQuerySchema = z.object({
  month: z.string().regex(MONTH_PATTERN).meta({
    description: 'Месяц календаря `YYYY-MM` (Asia/Tashkent).',
    example: '2026-10',
  }),
});

export type OperatorCalendarQuery = z.infer<typeof OperatorCalendarQuerySchema>;

export const CalendarDaySchema = z
  .object({
    date: isoDate().meta({ description: 'День.', example: '2026-10-06' }),
    visits: count('Визитов в этот день (по времени взятия маркета).', 2),
    visit_minutes_total: count('Минут в маркетах.', 190),
    rows_checked: count('Строк отмечено.', 84),
  })
  .meta({
    id: 'OperatorCalendarDay',
    description: 'День с визитами или отметками.',
  });

export const OperatorCalendarSchema = z
  .object({
    month: z
      .string()
      .meta({ description: 'Месяц `YYYY-MM`.', example: '2026-10' }),
    days: z.array(CalendarDaySchema).meta({
      description:
        'Только дни, когда оператор был в маркете или отмечал строки, по порядку.',
    }),
  })
  .meta({
    id: 'OperatorCalendar',
    description: 'Календарь визитов оператора за месяц.',
  });

export type OperatorCalendar = z.infer<typeof OperatorCalendarSchema>;

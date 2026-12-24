import { z } from 'zod';
import { RegionSchema } from '../../regions/dto/region.dto';
import { WaveWeekSchema } from '../../wave-weeks/dto/wave-week.dto';
import { WaveStatusCountsSchema } from '../../waves/dto/wave.dto';
import {
  countOf,
  DASHBOARD_EXAMPLE,
  MetricValueSchema,
  percentOf,
} from './dashboard-common.dto';

export const RowProgressSchema = z
  .object({
    total: countOf('Строк (SKU × маркет) в заданиях.', 1_200),
    not_marked: countOf('«Не отмечено» — оператор ещё не трогал.', 300),
    marked: countOf(
      'Отмечено оператором (любой статус, кроме «Не отмечено»).',
      900,
    ),
    attention: countOf('«Внимание» — ждут решения офиса.', 12),
    rework: countOf('«На доработке».', 4),
    office_checked: countOf('«Проверено офисом».', 640),
    with_warnings: countOf(
      'Строки с предупреждениями (отклонение от прошлой цены, лишний ноль, разрыв с ценой Korzinka) — в том числе уже принятые.',
      30,
    ),
  })
  .meta({
    id: 'DashboardRowProgress',
    description: 'Строки по статусам — по всем волнам (сборам) недели.',
  });

export type RowProgress = z.infer<typeof RowProgressSchema>;

const progressPercent = percentOf(
  'Отмечено строк, % от всех строк (один знак после запятой); `null` — строк нет.',
  75,
);

export const RegionProgressSchema = z
  .object({
    region: RegionSchema,
    tasks: WaveStatusCountsSchema,
    stores: countOf('Маркетов (разных) с заданиями.', 7),
    rows: RowProgressSchema,
    progress_percent: progressPercent,
    price_coverage: z.number().nullable().meta({
      description:
        'Метрика `coverage` справочника по строкам региона во всех волнах недели (доля 0…1, формат — в `price_coverage` сводки); `null` — не считается.',
      example: 0.82,
    }),
  })
  .meta({
    id: 'DashboardRegionProgress',
    description: 'Ход сбора в регионе — по всем волнам (сборам) недели.',
  });

export const BasketRowsSchema = z
  .object({
    basket_id: z.uuid().meta({
      description: 'Id корзины (см. `wave.waves[].basket`).',
      example: DASHBOARD_EXAMPLE.basketId,
    }),
    rows: countOf(
      'Строк отмечено в этот день по корзине, по всем волнам (сборам) недели.',
      60,
    ),
  })
  .meta({ id: 'DashboardBasketRows' });

export const CollectionDaySchema = z
  .object({
    date: z.iso.date().meta({
      description: 'День по Asia/Tashkent (`APP_TZ`).',
      example: '2026-12-15',
    }),
    is_today: z.boolean().meta({ description: 'Сегодня.', example: false }),
    is_future: z.boolean().meta({
      description: 'День ещё не наступил (столбец пустой).',
      example: false,
    }),
    total: countOf('Строк отмечено в этот день, все корзины.', 134),
    by_basket: z.array(BasketRowsSchema).meta({
      description:
        'По корзинам — для стопки столбца; корзины без строк опущены.',
    }),
  })
  .meta({ id: 'DashboardCollectionDay', description: 'Сбор за день.' });

export const CollectionSchema = z
  .object({
    checked_total: countOf(
      '«Проверено» на карточке: строк, отмеченных оператором, по всем волнам (сборам) недели.',
      1_340,
    ),
    checked_today: countOf('Из них отмечено сегодня.', 212),
    days: z.array(CollectionDaySchema).meta({
      description:
        'Дни волны от самого раннего старта до последнего дня срока сбора (и дни поздних отметок, если были), по порядку.',
    }),
  })
  .meta({
    id: 'DashboardCollection',
    description:
      '«Сбор по дням волны»: строка считается в дне своей последней отметки оператором (`entered_at`).',
  });

export const DashboardSummarySchema = z
  .object({
    wave: WaveWeekSchema.nullable().meta({
      description:
        'Выбранная волна; `null` — видимых волн ещё нет (остальное пусто).',
    }),
    region_id: z.uuid().nullable().meta({
      description: 'Фильтр региона из запроса; `null` — все свои регионы.',
      example: null,
    }),
    tasks: WaveStatusCountsSchema.describe(
      'Задания по статусам — по всем волнам (сборам) недели.',
    ),
    stores: countOf('Маркетов (разных) с заданиями: «из 21 маркета».', 21),
    rows: RowProgressSchema,
    progress_percent: progressPercent,
    price_coverage: MetricValueSchema.nullable().meta({
      description:
        'Покрытие цен по всем видимым строкам всех волн (сборов) недели (метрика `coverage` справочника по черновым данным, Q-41); `null` — метрики нет в справочнике.',
    }),
    regions: z.array(RegionProgressSchema).meta({
      description: '«Ход волны по регионам» — в порядке справочника регионов.',
    }),
    collection: CollectionSchema,
  })
  .meta({
    id: 'DashboardSummary',
    description:
      'Сводка дашборда: ход волны, покрытие, сбор по дням. Только регионы пользователя.',
  });

export type DashboardSummary = z.infer<typeof DashboardSummarySchema>;
export type CollectionDay = z.infer<typeof CollectionDaySchema>;
export type RegionProgress = z.infer<typeof RegionProgressSchema>;

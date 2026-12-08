import { z } from 'zod';
import {
  PaginationMetaSchema,
  PaginationQuerySchema,
} from '../../../common/dto/pagination.dto';
import {
  AppliedFilters,
  EXAMPLE,
  IndexFilterQuery,
  IndexWaveSchema,
  SkuRefSchema,
  WaveIdQuery,
} from './index-common.dto';

/** Предел строки поиска по коду и названию SKU. */
export const MEDIAN_SEARCH_MAX = 100;

export const MarketMedianQuerySchema = PaginationQuerySchema.extend({
  wave_id: WaveIdQuery,
  category_id: z.uuid().optional().meta({
    description: 'Только SKU этой категории.',
    example: EXAMPLE.category,
  }),
  km_number: z.coerce.number().int().optional().meta({
    description: 'Только SKU этого КМ.',
    example: 3,
  }),
  search: z.string().trim().min(1).max(MEDIAN_SEARCH_MAX).optional().meta({
    description: 'Поиск по коду SAP и названию SKU (без учёта регистра).',
    example: 'Hydrolife',
  }),
  only_with_median: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true')
    .meta({
      description: '`true` — только SKU с медианой (найдены у 3+ конкурентов).',
      example: 'false',
    }),
  ...IndexFilterQuery,
});

export type MarketMedianQuery = z.infer<typeof MarketMedianQuerySchema>;

const metricRef = (code: string, formula: string) =>
  z
    .object({
      formula: z.string().meta({
        description: `Формула метрики \`${code}\` из «Метрики и формулы».`,
        example: formula,
      }),
      version: z.int().meta({ description: 'Версия формулы.', example: 1 }),
    })
    .meta({ description: `Метрика \`${code}\`.` });

export const MarketMedianItemSchema = z
  .object({
    sku: SkuRefSchema,
    region_id: z
      .uuid()
      .meta({ description: 'Регион.', example: EXAMPLE.region }),
    category_id: z
      .uuid()
      .nullable()
      .meta({ description: 'Категория SKU.', example: EXAMPLE.category }),
    km_number: z
      .int()
      .nullable()
      .meta({ description: 'Номер КМ SKU.', example: 3 }),
    our_price: z.number().nullable().meta({
      description:
        'Наша цена в регионе, сум (самая частая среди конкурентов: зональные магазины отдельно).',
      example: 14_000,
    }),
    median: z.number().nullable().meta({
      description:
        'Медиана рынка, сум: от 3 конкурентов (базары входят), при чётном числе — среднее двух средних (метрика `market_median`). null — найден меньше чем у 3.',
      example: 14_700,
    }),
    min_price: z.number().nullable().meta({
      description: 'Минимальная цена конкурентов, сум (метрика `min_price`).',
      example: 13_900,
    }),
    max_price: z.number().nullable().meta({
      description: 'Максимальная цена конкурентов, сум (метрика `max_price`).',
      example: 15_900,
    }),
    deviation_from_median: z.number().nullable().meta({
      description: 'Наша цена / медиана − 1 (−0,05 — мы на 5% ниже медианы).',
      example: -0.0476,
    }),
    competitors_found: z.int().meta({
      description: 'У скольких конкурентов SKU найден.',
      example: 4,
    }),
    competitors_total: z.int().meta({
      description: 'Сколько конкурентов в волне региона.',
      example: 6,
    }),
  })
  .meta({ id: 'MarketMedianItem', description: 'Рынок по SKU в регионе.' });

export const MarketMedianSchema = z
  .object({
    wave: IndexWaveSchema,
    ...AppliedFilters,
    metrics: z
      .object({
        market_median: metricRef(
          'market_median',
          'IF(COUNT(found) >= 3, MEDIAN(competitor_price, found), NA())',
        ),
        pi_median: metricRef(
          'pi_median',
          'SUM(our_price * sales_qty, market_median > 0) / SUM(market_median * sales_qty, market_median > 0)',
        ),
      })
      .meta({ description: 'Формулы, по которым посчитано.' }),
    pi_to_median: z
      .array(
        z.object({
          region_id: z.uuid().nullable().meta({
            description: 'Регион; null — все регионы ответа вместе.',
            example: null,
          }),
          value: z.number().nullable().meta({
            description:
              'PI к медиане = Σ(наша × Q) / Σ(медиана × Q) по SKU с медианой (с учётом фильтров категории, КМ и поиска).',
            example: 0.9634,
          }),
          skus_with_median: z
            .int()
            .meta({ description: 'SKU с медианой.', example: 88 }),
          skus_total: z.int().meta({ description: 'Всего SKU.', example: 101 }),
        }),
      )
      .meta({ description: 'PI к медиане рынка по регионам и всего.' }),
    items: z
      .array(MarketMedianItemSchema)
      .meta({ description: 'SKU текущей страницы (по коду SAP).' }),
    meta: PaginationMetaSchema,
  })
  .meta({
    id: 'MarketMedian',
    description: 'Медиана рынка, минимум и максимум по SKU и PI к медиане.',
  });

export type MarketMedianDto = z.infer<typeof MarketMedianSchema>;

import { z } from 'zod';
import { commercialField } from '../../../common/security/commercial-fields';
import { WaveSource } from '../domain/index-wave';
import {
  AppliedFilters,
  EXAMPLE,
  FormulaFields,
  IndexFilterQuery,
  IndexValueFields,
  IndexWaveSchema,
  SkuRefSchema,
  WaveIdQuery,
} from './index-common.dto';

/** Сколько недель в тренде по умолчанию и максимум. */
export const TREND_WAVES = { default: 12, max: 52 } as const;
/** Сколько SKU с наибольшим вкладом по умолчанию и максимум. */
export const TOP_CONTRIBUTIONS = { default: 20, max: 200 } as const;

export const TrendQuerySchema = z.object({
  basket_id: z
    .uuid()
    .meta({ description: 'Корзина тренда.', example: EXAMPLE.basket }),
  chain_id: z.uuid().optional().meta({
    description: 'Только эта сеть; без неё — все конкуренты корзины.',
    example: EXAMPLE.chain,
  }),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(TREND_WAVES.max)
    .default(TREND_WAVES.default)
    .meta({
      description: `Сколько последних недель со сборами (не самих сборов): от 1 до ${String(TREND_WAVES.max)}, по умолчанию ${String(TREND_WAVES.default)}.`,
      example: TREND_WAVES.default,
    }),
  ...IndexFilterQuery,
});

export type TrendQuery = z.infer<typeof TrendQuerySchema>;

export const TrendPointSchema = z
  .object({
    iso_year: z.int().meta({ description: 'ISO-год недели.', example: 2026 }),
    number: z.int().meta({ description: 'Номер волны.', example: 45 }),
    starts_at: z.iso.datetime({ offset: true }).meta({
      description:
        'Старт собранной волны точки; недели из Excel — самый ранний из загруженных.',
      example: '2026-11-02T00:00:00+05:00',
    }),
    source: z.enum(WaveSource).meta({
      description:
        '`collected` — собранная волна; `imported` — загружена из Excel (пометка «загружено»).',
      example: WaveSource.Collected,
    }),
    wave_ids: z.array(z.uuid()).meta({
      description:
        'Волны точки: одна собранная (сборов за неделю несколько — последний по старту, где есть цены; цен нет — последний начатый) и загруженные из Excel по регионам. Для перехода к PI волны.',
      example: [EXAMPLE.wave],
    }),
  })
  .meta({ id: 'TrendPoint', description: 'Волна (неделя) тренда.' });

export const TrendItemSchema = z
  .object({
    iso_year: z.int().meta({ description: 'ISO-год недели.', example: 2026 }),
    number: z.int().meta({ description: 'Номер волны.', example: 45 }),
    chain_id: z
      .uuid()
      .nullable()
      .meta({ description: 'Сеть.', example: EXAMPLE.chain }),
    ...IndexValueFields,
  })
  .meta({ id: 'TrendItem', description: 'PI сети в волне.' });

export const TrendSchema = z
  .object({
    basket_id: z
      .uuid()
      .meta({ description: 'Корзина.', example: EXAMPLE.basket }),
    chain_id: z
      .uuid()
      .nullable()
      .meta({ description: 'Сеть фильтра; null — все.', example: null }),
    ...AppliedFilters,
    ...FormulaFields,
    points: z.array(TrendPointSchema).meta({
      description: 'Волны тренда по возрастанию даты.',
    }),
    items: z.array(TrendItemSchema).meta({
      description: 'PI каждой сети в каждой волне (ряд на графике — сеть).',
    }),
  })
  .meta({ id: 'IndexTrend', description: 'Тренд PI по волнам.' });

export type TrendDto = z.infer<typeof TrendSchema>;

export const ContributionQuerySchema = z.object({
  wave_id: WaveIdQuery,
  chain_id: z.uuid().optional().meta({
    description: 'Только эта сеть; без неё — все сети волны вперемешку.',
    example: EXAMPLE.chain,
  }),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(TOP_CONTRIBUTIONS.max)
    .default(TOP_CONTRIBUTIONS.default)
    .meta({
      description: `Сколько SKU: от 1 до ${String(TOP_CONTRIBUTIONS.max)}, по умолчанию ${String(TOP_CONTRIBUTIONS.default)}.`,
      example: TOP_CONTRIBUTIONS.default,
    }),
  ...IndexFilterQuery,
});

export type ContributionQuery = z.infer<typeof ContributionQuerySchema>;

export const ContributionItemSchema = z
  .object({
    sku: SkuRefSchema,
    chain_id: z.uuid().meta({ description: 'Сеть.', example: EXAMPLE.chain }),
    region_id: z
      .uuid()
      .meta({ description: 'Регион строки.', example: EXAMPLE.region }),
    our_price: z
      .number()
      .meta({ description: 'Наша цена, сум.', example: 11390 }),
    competitor_price: z.number().meta({
      description:
        'Цена конкурента для PI (на нашу фасовку, по правилам промо), сум.',
      example: 11490,
    }),
    sales_volume: commercialField(
      z.number(),
      'Объём продаж SKU — вес в PI (шт или кг).',
      61831,
    ),
    weight: z.number().meta({
      description:
        'Вес SKU в PI сети: доля в обороте конкурента по найденным SKU (0–1).',
      example: 0.0412,
    }),
    deviation: z.number().meta({
      description:
        'Отклонение нашей цены: наша / конкурент − 1 (−0,05 — мы дешевле на 5%).',
      example: -0.0087,
    }),
    contribution: z.number().meta({
      description:
        'Вклад в PI − 1 = вес × отклонение; сумма по SKU сети = PI − 1 (по формуле ТЗ). > 0 — тянет PI вверх.',
      example: -0.00036,
    }),
  })
  .meta({ id: 'ContributionItem', description: 'SKU и его вклад в PI.' });

export const ContributionsSchema = z
  .object({
    wave: IndexWaveSchema,
    chain_id: z
      .uuid()
      .nullable()
      .meta({ description: 'Сеть фильтра; null — все.', example: null }),
    ...AppliedFilters,
    ...FormulaFields,
    chains: z
      .array(
        z.object({
          chain_id: z
            .uuid()
            .nullable()
            .meta({ description: 'Сеть.', example: EXAMPLE.chain }),
          ...IndexValueFields,
        }),
      )
      .meta({ description: 'PI сетей, к которым относятся вклады.' }),
    items: z.array(ContributionItemSchema).meta({
      description: 'SKU с наибольшим по модулю вкладом, сильнейшие сверху.',
    }),
  })
  .meta({
    id: 'IndexContributions',
    description: 'SKU с наибольшим вкладом в PI.',
  });

export type ContributionsDto = z.infer<typeof ContributionsSchema>;

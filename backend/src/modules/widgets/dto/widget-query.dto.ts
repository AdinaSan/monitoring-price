import { z } from 'zod';
import { ANALYTICS_EXAMPLE } from '../../analytics/dto/analytics-refs.dto';
import {
  RegionFilterField,
  WAVE_WEEK_EXAMPLE,
  WeekQueryFields,
  weekPairIsComplete,
} from '../../wave-weeks/dto/wave-week.dto';
import { PriceComparison } from '../widget.enums';
import { WIDGET_LIMIT } from '../widgets.constants';

/** Выбор волны: `wave_id` или неделя `iso_year` + `number`; ничего — последняя неделя. */
export const WaveSelectionFields = {
  wave_id: z.uuid().optional().meta({
    description:
      'Одна волна (одна корзина). Нельзя вместе с `iso_year`/`number`. Нет такой волны — 404; у волны нет заданий в своих регионах — 403.',
    example: WAVE_WEEK_EXAMPLE.waveId,
  }),
  ...WeekQueryFields,
} as const;

export const BasketFilterField = {
  basket_id: z.uuid().optional().meta({
    description: 'Только волны этой корзины. Не задана — все корзины.',
    example: ANALYTICS_EXAMPLE.basketId,
  }),
} as const;

export const SkuField = {
  sku_id: z.uuid().meta({
    description: 'SKU виджета (обязателен). Нет такого SKU — 404.',
    example: ANALYTICS_EXAMPLE.skuId,
  }),
} as const;

export const ChainFilterField = {
  chain_id: z.uuid().optional().meta({
    description: 'Только эта сеть (или базар). Не задана — все конкуренты.',
    example: ANALYTICS_EXAMPLE.chainId,
  }),
} as const;

export const LimitField = {
  limit: z.coerce
    .number()
    .int()
    .min(WIDGET_LIMIT.min)
    .max(WIDGET_LIMIT.max)
    .default(WIDGET_LIMIT.default)
    .meta({
      description: `Сколько позиций показать: ${WIDGET_LIMIT.min}–${WIDGET_LIMIT.max}, по умолчанию ${WIDGET_LIMIT.default}.`,
      example: WIDGET_LIMIT.default,
    }),
} as const;

export const CompareField = {
  compare: z.enum(PriceComparison).default(PriceComparison.PreviousWave).meta({
    description:
      'С чем сравнивать: `previous_wave` — прошлая волна той же корзины (по умолчанию), `month` — волна той же корзины не позже чем за 4 недели до текущей. Сравниваются цены одного SKU в одном маркете в обеих волнах.',
    example: PriceComparison.PreviousWave,
  }),
} as const;

/** Поля волновых виджетов: волна, регион, корзина. */
export const WaveScopeFields = {
  ...WaveSelectionFields,
  ...RegionFilterField,
  ...BasketFilterField,
} as const;

interface WaveSelectionShape {
  wave_id?: string;
  iso_year?: number;
  number?: number;
}

/** Проверки выбора волны: пара `iso_year` + `number`, `wave_id` без недели. */
export function withWaveRefinements<T extends z.ZodType<WaveSelectionShape>>(
  schema: T,
) {
  return schema
    .refine(weekPairIsComplete, {
      error: 'iso_year and number go together',
      path: ['number'],
    })
    .refine(
      (query) => query.wave_id === undefined || query.iso_year === undefined,
      { error: 'wave_id excludes iso_year and number', path: ['wave_id'] },
    );
}

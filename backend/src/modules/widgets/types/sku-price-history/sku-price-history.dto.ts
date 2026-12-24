import { z } from 'zod';
import {
  ChainRefSchema,
  SkuRefSchema,
} from '../../../analytics/dto/analytics-refs.dto';
import {
  PeriodWeeksField,
  WeekRefSchema,
} from '../../../analytics/dto/period.dto';
import { RegionFilterField } from '../../../wave-weeks/dto/wave-week.dto';
import {
  changeField,
  priceField,
  widgetTypeField,
  EmptyReasonField,
} from '../../dto/widget-common.dto';
import {
  BasketFilterField,
  ChainFilterField,
  SkuField,
} from '../../dto/widget-query.dto';
import { WidgetType } from '../../widget.enums';

export const SkuPriceHistoryQuerySchema = z.object({
  ...SkuField,
  ...ChainFilterField,
  ...RegionFilterField,
  ...BasketFilterField,
  ...PeriodWeeksField,
});

export type SkuPriceHistoryQuery = z.infer<typeof SkuPriceHistoryQuerySchema>;

const SkuPriceSeriesSchema = z
  .object({
    chain: ChainRefSchema,
    prices: z.array(z.number().min(0).nullable()).meta({
      description:
        'Средняя наблюдённая цена по маркетам сети на каждой неделе оси `weeks`, сум (до 2 знаков); `null` — в эту неделю не видели.',
      example: [18_500, null, 18_900],
    }),
    promo: z.array(z.boolean()).meta({
      description:
        'По оси `weeks`: `true` — хотя бы в одном маркете сети была акция (точку можно выделить).',
      example: [false, false, true],
    }),
    first_price: priceField('Первая известная цена периода, сум.', 18_500),
    last_price: priceField('Последняя известная цена периода, сум.', 18_900),
    change_percent: changeField(
      'Изменение последней цены к первой, % (до 0,1).',
      2.2,
    ),
  })
  .meta({ id: 'SkuPriceSeries', description: 'Ряд цены SKU в одной сети.' });

export const SkuPriceHistoryWidgetSchema = z
  .object({
    type: widgetTypeField(WidgetType.SkuPriceHistory),
    empty_reason: EmptyReasonField,
    sku: SkuRefSchema,
    weeks: z.array(WeekRefSchema).meta({
      description: 'Ось X — недели (волны) периода по возрастанию.',
    }),
    series: z.array(SkuPriceSeriesSchema).meta({
      description: 'Ряды по сетям (по названию).',
    }),
  })
  .meta({
    id: 'SkuPriceHistoryWidget',
    description:
      '«История цены SKU»: как менялась цена одного товара по неделям и сетям.',
  });

export type SkuPriceHistoryWidgetData = z.infer<
  typeof SkuPriceHistoryWidgetSchema
>;

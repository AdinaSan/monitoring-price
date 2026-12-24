import { z } from 'zod';
import {
  ChainRefSchema,
  SkuRefSchema,
} from '../../../analytics/dto/analytics-refs.dto';
import {
  priceField,
  WidgetWaveField,
  widgetTypeField,
  EmptyReasonField,
} from '../../dto/widget-common.dto';
import {
  SkuField,
  WaveScopeFields,
  withWaveRefinements,
} from '../../dto/widget-query.dto';
import { WidgetType } from '../../widget.enums';

export const SkuChainPricesQuerySchema = withWaveRefinements(
  z.object({ ...SkuField, ...WaveScopeFields }),
);

export type SkuChainPricesQuery = z.infer<typeof SkuChainPricesQuerySchema>;

const count = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

const ChainPriceSchema = z
  .object({
    chain: ChainRefSchema,
    price: priceField(
      'Средняя наблюдённая цена по маркетам сети, сум (до 2 знаков).',
      18_900,
    ),
    min_price: priceField('Минимальная цена среди маркетов сети, сум.', 18_500),
    max_price: priceField(
      'Максимальная цена среди маркетов сети, сум.',
      19_300,
    ),
    stores: count('Маркетов сети, где SKU видели с ценой.', 2),
    promo_stores: count('Из них — по акции.', 1),
  })
  .meta({ id: 'SkuChainPrice', description: 'Цена SKU в одной сети.' });

export const SkuChainPricesWidgetSchema = z
  .object({
    type: widgetTypeField(WidgetType.SkuChainPrices),
    empty_reason: EmptyReasonField,
    sku: SkuRefSchema,
    wave: WidgetWaveField,
    chains: z.array(ChainPriceSchema).meta({
      description: 'Сети и базары — от самой высокой цены к самой низкой.',
    }),
    median_price: priceField(
      'Медиана средних цен сетей, сум; `null` — меньше 3 сетей (как медиана рынка в ТЗ §6).',
      18_700,
    ),
  })
  .meta({
    id: 'SkuChainPricesWidget',
    description:
      '«Цена SKU по сетям»: одна позиция — текущие цены в сетях и на базарах за выбранную волну.',
  });

export type SkuChainPricesWidgetData = z.infer<
  typeof SkuChainPricesWidgetSchema
>;

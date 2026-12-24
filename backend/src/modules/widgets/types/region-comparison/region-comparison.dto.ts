import { z } from 'zod';
import { BasketRefSchema } from '../../../dashboard/dto/dashboard-common.dto';
import { RegionSchema } from '../../../regions/dto/region.dto';
import { WaveEntryFields } from '../../dto/wave-entry.dto';
import {
  priceField,
  WidgetWaveField,
  widgetTypeField,
  EmptyReasonField,
} from '../../dto/widget-common.dto';
import {
  BasketFilterField,
  WaveSelectionFields,
  withWaveRefinements,
} from '../../dto/widget-query.dto';
import { WidgetType } from '../../widget.enums';

export const RegionComparisonQuerySchema = withWaveRefinements(
  z.object({ ...WaveSelectionFields, ...BasketFilterField }),
);

export type RegionComparisonQuery = z.infer<typeof RegionComparisonQuerySchema>;

const count = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

const RegionBasketCostSchema = z
  .object({
    region: RegionSchema,
    cost: priceField(
      'Сравнимая стоимость корзины, сум: сумма медиан цен конкурентов региона по SKU, найденным во всех регионах блока (`common_skus`); `null` — общих SKU нет.',
      1_284_000,
    ),
    cost_all_found: priceField(
      'Стоимость по всем SKU, найденным в регионе (несравнима между регионами, для подсказки), сум.',
      1_301_500,
    ),
    skus_found: count('SKU, найденных в регионе.', 118),
  })
  .meta({
    id: 'RegionBasketCost',
    description: 'Стоимость корзины в одном регионе.',
  });

const BasketRegionsSchema = z
  .object({
    basket: BasketRefSchema,
    ...WaveEntryFields,
    common_skus: count('SKU, найденных во всех регионах блока.', 112),
    regions: z.array(RegionBasketCostSchema).meta({
      description: 'Регионы — от самой дорогой корзины к самой дешёвой.',
    }),
  })
  .meta({
    id: 'BasketRegions',
    description: 'Сравнение регионов по одному сбору корзины.',
  });

export const RegionComparisonWidgetSchema = z
  .object({
    type: widgetTypeField(WidgetType.RegionComparison),
    empty_reason: EmptyReasonField,
    wave: WidgetWaveField,
    baskets: z.array(BasketRegionsSchema).meta({
      description:
        'Блоки по сборам недели (по коду корзины, затем по старту). У корзины с несколькими сборами в неделе — несколько блоков; ключ блока — `wave_id`.',
    }),
  })
  .meta({
    id: 'RegionComparisonWidget',
    description:
      '«Сравнение регионов»: стоимость корзины в Ташкенте, Самарканде, Фергане… за выбранную волну, только свои регионы.',
  });

export type RegionComparisonWidgetData = z.infer<
  typeof RegionComparisonWidgetSchema
>;

import { z } from 'zod';
import { SkuSet } from '../../../common/enums';
import { SkuSetSchema } from './sku-fields.schemas';

const count = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

export const SkuSetSummarySchema = z
  .object({
    set: SkuSetSchema,
    skus_count: count('Действующих SKU в наборе.', 97),
    without_price_count: count(
      'Из них без цены ни в одном действующем магазине Korzinka.',
      4,
    ),
    without_sales_count: count('Из них без объёма продаж.', 2),
  })
  .meta({ id: 'SkuSetSummary', description: 'Сводка по набору SKU.' });

export type SkuSetSummary = z.infer<typeof SkuSetSummarySchema>;

export const SkuSetsOverviewSchema = z
  .object({
    items: z.array(SkuSetSummarySchema).meta({
      description:
        'Все наборы в постоянном порядке: KVI, SKVI, TOP, First Price.',
    }),
    without_set_count: count(
      'Действующих SKU, которые не входят ни в один набор.',
      1240,
    ),
  })
  .meta({
    id: 'SkuSetsOverview',
    description:
      'Наборы SKU: сколько товаров и скольким не хватает цены или продаж.',
  });

export type SkuSetsOverview = z.infer<typeof SkuSetsOverviewSchema>;

export const SKU_SETS_OVERVIEW_EXAMPLE: SkuSetsOverview = {
  items: [
    {
      set: SkuSet.Kvi,
      skus_count: 97,
      without_price_count: 4,
      without_sales_count: 2,
    },
    {
      set: SkuSet.Skvi,
      skus_count: 40,
      without_price_count: 0,
      without_sales_count: 0,
    },
    {
      set: SkuSet.Top,
      skus_count: 100,
      without_price_count: 1,
      without_sales_count: 0,
    },
    {
      set: SkuSet.FirstPrice,
      skus_count: 60,
      without_price_count: 3,
      without_sales_count: 5,
    },
  ],
  without_set_count: 1240,
};

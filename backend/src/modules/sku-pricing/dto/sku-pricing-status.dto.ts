import { z } from 'zod';
import { updatedAtField } from './sku-pricing.fields';

const count = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

export const SkuPricingStatusSchema = z
  .object({
    prices_updated_at: updatedAtField().meta({
      description:
        'Когда последний раз менялась хотя бы одна цена (файлом или вручную); `null` — цен ещё нет. Повторная загрузка того же файла дату не меняет.',
    }),
    prices_count: count('Сколько цен записано (магазин + SKU).', 1_240),
    sales_updated_at: updatedAtField().meta({
      description:
        'Когда последний раз менялся объём продаж или закуп; `null` — продаж ещё нет.',
    }),
    sales_count: count('У скольких SKU есть объём продаж.', 210),
    skus_with_set_count: count('Действующих SKU хотя бы в одном наборе.', 215),
    without_price_count: count(
      'Из них без цены ни в одном действующем магазине Korzinka.',
      6,
    ),
    without_sales_count: count('Из них без объёма продаж.', 5),
  })
  .meta({
    id: 'SkuPricingStatus',
    description:
      'Состояние «Цен и продаж»: свежесть и чего не хватает SKU из наборов.',
  });
export type SkuPricingStatus = z.infer<typeof SkuPricingStatusSchema>;

export const SKU_PRICING_STATUS_EXAMPLE: SkuPricingStatus = {
  prices_updated_at: '2026-12-24T09:30:00.000Z',
  prices_count: 1_240,
  sales_updated_at: '2026-12-24T09:30:00.000Z',
  sales_count: 210,
  skus_with_set_count: 215,
  without_price_count: 6,
  without_sales_count: 5,
};

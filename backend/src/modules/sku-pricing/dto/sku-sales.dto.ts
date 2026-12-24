import { z } from 'zod';
import {
  paginatedResponseSchema,
  PaginationQuerySchema,
} from '../../../common/dto/pagination.dto';
import { commercialField } from '../../../common/security/commercial-fields';
import { searchField } from '../../locations/shared/location-schemas';
import { SkuSetFilterSchema } from '../../skus/dto/sku-requests.dto';
import { SKU_PRICING_LIMITS } from '../sku-pricing.constants';
import {
  PRICING_SKU_EXAMPLE,
  pricingSkuFields,
  updatedAtField,
} from './sku-pricing.fields';

export const SKU_SALES_EXAMPLE = {
  ...PRICING_SKU_EXAMPLE,
  sales_volume: 70_452,
  purchase_price: 4_172.5,
  period_from: '2026-12-12',
  period_to: '2026-12-22',
  updated_at: '2026-12-24T09:30:00.000Z',
};

const periodDate = (description: string, example: string) =>
  z.iso.date().nullable().meta({ description, example });

export const SkuSalesSchema = z
  .object({
    ...pricingSkuFields,
    sales_volume: commercialField(
      z.number().nonnegative().nullable(),
      'Объём продаж за период по всей сети, в единицах продажи (шт или кг) — вес SKU в PI; `null` — не загружен.',
      70_452,
    ),
    purchase_price: commercialField(
      z.number().nonnegative().nullable(),
      'Закупочная цена за единицу, сум (до 4 знаков); `null` — не указана.',
      4_172.5,
    ),
    period_from: periodDate(
      'Начало периода продаж (`YYYY-MM-DD`); `null` — не указан.',
      '2026-12-12',
    ),
    period_to: periodDate(
      'Конец периода продаж включительно (`YYYY-MM-DD`); `null` — не указан.',
      '2026-12-22',
    ),
    updated_at: updatedAtField(),
  })
  .meta({
    id: 'SkuSales',
    description:
      'Продажи и закупочная цена SKU по сети Korzinka — одни на все корзины (файл «Цены и продажи», лист «Продажи»).',
  });
export type SkuSales = z.infer<typeof SkuSalesSchema>;

export const SkuSalesPageSchema = paginatedResponseSchema(
  SkuSalesSchema,
  'SkuSalesPage',
);

export const SKU_SALES_PAGE_EXAMPLE = {
  items: [SKU_SALES_EXAMPLE],
  meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
};

export const ListSkuSalesQuerySchema = PaginationQuerySchema.extend({
  q: searchField('Поиск по коду и наименованию SKU.', 'вода'),
  set: SkuSetFilterSchema.optional().meta({
    description: 'Только SKU этого набора; `none` — без набора.',
  }),
  has_sales: z.stringbool().default(true).meta({
    description:
      '`true` (по умолчанию) — SKU, у которых есть объём продаж; `false` — действующие SKU без него.',
    example: true,
  }),
});
export type ListSkuSalesQuery = z.infer<typeof ListSkuSalesQuerySchema>;

export const SaveSkuSalesRequestSchema = z
  .object({
    sales_volume: z
      .number()
      .nonnegative()
      .max(SKU_PRICING_LIMITS.SALES_VOLUME_MAX)
      .meta({
        description:
          'Объём продаж за период, шт или кг (до 3 знаков); 0 — SKU не влияет на PI.',
        example: 70_452,
      }),
    purchase_price: z
      .number()
      .nonnegative()
      .max(SKU_PRICING_LIMITS.PURCHASE_PRICE_MAX)
      .nullable()
      .optional()
      .meta({
        description:
          'Закупочная цена за единицу, сум (до 4 знаков). Не передана — не меняется; `null` — очистить.',
        example: 4_172.5,
      }),
    period_from: periodDate(
      'Начало периода продаж; `null` или не передано — не указан.',
      '2026-12-12',
    ).default(null),
    period_to: periodDate(
      'Конец периода продаж; задаётся вместе с началом, не раньше его.',
      '2026-12-22',
    ).default(null),
  })
  .refine((body) => (body.period_from === null) === (body.period_to === null), {
    error: 'period_from и period_to задаются только вместе',
    path: ['period_to'],
  })
  .refine(
    (body) =>
      body.period_from === null ||
      body.period_to === null ||
      body.period_from <= body.period_to,
    { error: 'period_to не раньше period_from', path: ['period_to'] },
  )
  .meta({
    id: 'SaveSkuSalesRequest',
    description: 'Продажи SKU: объём и период заменяются (идемпотентно).',
  });
export type SaveSkuSalesRequest = z.infer<typeof SaveSkuSalesRequestSchema>;

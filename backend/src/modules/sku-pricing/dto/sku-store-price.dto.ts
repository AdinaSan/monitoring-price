import { z } from 'zod';
import {
  paginatedResponseSchema,
  PaginationQuerySchema,
} from '../../../common/dto/pagination.dto';
import { searchField } from '../../locations/shared/location-schemas';
import { SkuSetFilterSchema } from '../../skus/dto/sku-requests.dto';
import {
  priceSumField,
  PRICING_SKU_EXAMPLE,
  pricingSkuFields,
  updatedAtField,
} from './sku-pricing.fields';

const REGULAR_BELOW_PRICE = 'regular_price must be >= price';

export const SKU_STORE_PRICE_EXAMPLE = {
  ...PRICING_SKU_EXAMPLE,
  price: 4_790,
  regular_price: 5_490,
  is_promo: true,
  promo_until: '2026-12-31',
  updated_at: '2026-12-24T09:30:00.000Z',
};

export const SkuStorePriceSchema = z
  .object({
    ...pricingSkuFields,
    price: priceSumField(
      'Цена на полке магазина за единицу продажи, сум (целое), с нашей акцией, если она идёт; `null` — цены в этом магазине нет.',
      4_790,
    ).nullable(),
    regular_price: priceSumField(
      'Цена без акции, сум (целое); `null` — не указана.',
      5_490,
    ).nullable(),
    is_promo: z.boolean().meta({
      description: 'Идёт наша акция: `regular_price` задана и больше `price`.',
      example: true,
    }),
    promo_until: z.iso.date().nullable().meta({
      description:
        'Последний день нашей акции включительно (`YYYY-MM-DD`); `null` — не указан.',
      example: '2026-12-31',
    }),
    updated_at: updatedAtField(),
  })
  .meta({
    id: 'SkuStorePrice',
    description:
      'Цена SKU в нашем магазине — одна на все корзины (файл «Цены и продажи»). Не путать с `OurStorePrice` — ценой из файла отдельной корзины.',
  });
export type SkuStorePrice = z.infer<typeof SkuStorePriceSchema>;

export const SkuStorePricePageSchema = paginatedResponseSchema(
  SkuStorePriceSchema,
  'SkuStorePricePage',
);

export const SKU_STORE_PRICE_PAGE_EXAMPLE = {
  items: [SKU_STORE_PRICE_EXAMPLE],
  meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
};

export const ListSkuStorePricesQuerySchema = PaginationQuerySchema.extend({
  q: searchField('Поиск по коду и наименованию SKU.', 'вода'),
  set: SkuSetFilterSchema.optional().meta({
    description: 'Только SKU этого набора; `none` — без набора.',
  }),
  has_price: z.stringbool().default(true).meta({
    description:
      '`true` (по умолчанию) — SKU, у которых в этом магазине есть цена; `false` — «Без цены»: действующие SKU (или SKU набора `set`), у которых её нет.',
    example: true,
  }),
});
export type ListSkuStorePricesQuery = z.infer<
  typeof ListSkuStorePricesQuerySchema
>;

export const SaveSkuStorePriceRequestSchema = z
  .object({
    price: priceSumField('Цена на полке, сум (целое, больше 0).', 4_790),
    regular_price: priceSumField(
      'Цена без акции, сум (целое); не меньше `price`. `null` или не передана — нет.',
      5_490,
    )
      .nullable()
      .default(null),
    promo_until: z.iso.date().nullable().default(null).meta({
      description:
        'Последний день акции включительно (`YYYY-MM-DD`); `null` или не передан — нет.',
      example: '2026-12-31',
    }),
  })
  .refine(
    (body) => body.regular_price === null || body.regular_price >= body.price,
    { error: REGULAR_BELOW_PRICE, path: ['regular_price'] },
  )
  .meta({
    id: 'SaveSkuStorePriceRequest',
    description:
      'Цена SKU в нашем магазине: значения заменяются целиком (идемпотентно).',
  });
export type SaveSkuStorePriceRequest = z.infer<
  typeof SaveSkuStorePriceRequestSchema
>;

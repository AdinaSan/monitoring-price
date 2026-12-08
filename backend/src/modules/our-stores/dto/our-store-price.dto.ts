import { z } from 'zod';
import {
  paginatedResponseSchema,
  PaginationQuerySchema,
} from '../../../common/dto/pagination.dto';
import { BasketVersionStatus } from '../../../common/enums';
import { searchField } from '../../locations/shared/location-schemas';

/** Максимум int4 — предел колонки цены (сум). */
const MAX_PRICE_SUM = 2_147_483_647;
export const MAX_PRICES_PER_REQUEST = 500;

export enum PriceVersionFilter {
  Active = 'active',
  All = 'all',
}

export const OUR_STORE_PRICE_EXAMPLE = {
  basket_item_id: '0194a1b2-0000-7000-8000-0000000000b1',
  sku_id: '0194a1b2-0000-7000-8000-0000000000a1',
  sku_code: '104233',
  sku_name: 'Молоко 3.2% 1 л',
  basket_id: '0194a1b2-0000-7000-8000-000000000091',
  basket_code: 'FIRST_PRICE',
  basket_name: 'First Price',
  version_id: '0194a1b2-0000-7000-8000-000000000081',
  version: 3,
  version_status: BasketVersionStatus.Active,
  price: 11_900,
  regular_price: 12_900,
  is_promo: true,
  our_promo_until: '2026-12-31',
  updated_at: '2026-12-07T10:00:00.000Z',
} as const;

const priceField = (description: string, example: number) =>
  z.int().positive().max(MAX_PRICE_SUM).meta({ description, example });

export const OurStorePriceSchema = z
  .object({
    basket_item_id: z.uuid().meta({
      description:
        'Строка корзины (SKU в версии корзины), к которой относится цена.',
      example: OUR_STORE_PRICE_EXAMPLE.basket_item_id,
    }),
    sku_id: z.uuid().meta({
      description: 'Id SKU.',
      example: OUR_STORE_PRICE_EXAMPLE.sku_id,
    }),
    sku_code: z.string().meta({
      description: 'Код SKU (SAP).',
      example: OUR_STORE_PRICE_EXAMPLE.sku_code,
    }),
    sku_name: z.string().meta({
      description: 'Название SKU.',
      example: OUR_STORE_PRICE_EXAMPLE.sku_name,
    }),
    basket_id: z.uuid().meta({
      description: 'Корзина.',
      example: OUR_STORE_PRICE_EXAMPLE.basket_id,
    }),
    basket_code: z.string().meta({
      description: 'Код корзины.',
      example: OUR_STORE_PRICE_EXAMPLE.basket_code,
    }),
    basket_name: z.string().meta({
      description: 'Название корзины.',
      example: OUR_STORE_PRICE_EXAMPLE.basket_name,
    }),
    version_id: z.uuid().meta({
      description: 'Версия корзины, в которой стоит строка.',
      example: OUR_STORE_PRICE_EXAMPLE.version_id,
    }),
    version: z.int().meta({ description: 'Номер версии корзины.', example: 3 }),
    version_status: z.enum(BasketVersionStatus).meta({
      description:
        'Статус версии: `draft`, `active`, `superseded` (цены заменённых версий — история).',
      example: BasketVersionStatus.Active,
    }),
    price: priceField(
      'Текущая цена на полке нашего магазина за упаковку, сум (целое), с учётом нашей акции, если она идёт.',
      11_900,
    ),
    regular_price: priceField(
      'Регулярная цена без акции, сум (целое); `price` меньше неё — акционная цена. Должна быть не меньше `price`.',
      12_900,
    ).nullable(),
    is_promo: z.boolean().meta({
      description: 'Идёт наша акция: `regular_price` задана и больше `price`.',
      example: true,
    }),
    our_promo_until: z.iso.date().nullable().meta({
      description:
        'Срок нашей акции из строки корзины (только чтение; задаётся при загрузке корзины); `null` — не указан.',
      example: '2026-12-31',
    }),
    updated_at: z.iso.datetime({ offset: true }).meta({
      description: 'Когда цена изменена (ISO 8601).',
      example: OUR_STORE_PRICE_EXAMPLE.updated_at,
    }),
  })
  .meta({
    id: 'OurStorePrice',
    description:
      'Цена нашего магазина по позиции корзины (SKU в версии). Сравнивается с ценой парного базара в First Price (ТЗ §6).',
  });
export type OurStorePrice = z.infer<typeof OurStorePriceSchema>;

/** Позиция корзины, для которой у нашего магазина цены ещё нет (можно создать через `PUT`). */
export const OurStorePriceGapSchema = OurStorePriceSchema.pick({
  basket_item_id: true,
  sku_id: true,
  sku_code: true,
  sku_name: true,
  basket_id: true,
  basket_code: true,
  basket_name: true,
  version_id: true,
  version: true,
  version_status: true,
  our_promo_until: true,
}).meta({
  id: 'OurStorePriceGap',
  description:
    'Позиция корзины (SKU в версии), для которой у нашего магазина ещё нет цены. `basket_item_id` передаётся в `PUT /our-stores/{id}/prices`, чтобы создать цену.',
});
export type OurStorePriceGap = z.infer<typeof OurStorePriceGapSchema>;
export const OurStorePriceGapPageSchema = paginatedResponseSchema(
  OurStorePriceGapSchema,
  'OurStorePriceGapPage',
);

export const OUR_STORE_PRICE_GAP_PAGE_EXAMPLE = {
  items: [
    {
      basket_item_id: OUR_STORE_PRICE_EXAMPLE.basket_item_id,
      sku_id: OUR_STORE_PRICE_EXAMPLE.sku_id,
      sku_code: OUR_STORE_PRICE_EXAMPLE.sku_code,
      sku_name: OUR_STORE_PRICE_EXAMPLE.sku_name,
      basket_id: OUR_STORE_PRICE_EXAMPLE.basket_id,
      basket_code: OUR_STORE_PRICE_EXAMPLE.basket_code,
      basket_name: OUR_STORE_PRICE_EXAMPLE.basket_name,
      version_id: OUR_STORE_PRICE_EXAMPLE.version_id,
      version: OUR_STORE_PRICE_EXAMPLE.version,
      version_status: OUR_STORE_PRICE_EXAMPLE.version_status,
      our_promo_until: OUR_STORE_PRICE_EXAMPLE.our_promo_until,
    },
  ],
  meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
} as const;

export const OurStorePricePageSchema = paginatedResponseSchema(
  OurStorePriceSchema,
  'OurStorePricePage',
);

export const OUR_STORE_PRICE_PAGE_EXAMPLE = {
  items: [OUR_STORE_PRICE_EXAMPLE],
  meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
} as const;

export const OurStorePriceListSchema = z
  .object({
    items: z
      .array(OurStorePriceSchema)
      .meta({ description: 'Сохранённые цены в порядке запроса.' }),
  })
  .meta({
    id: 'OurStorePriceList',
    description: 'Результат массового сохранения цен.',
  });
export type OurStorePriceList = z.infer<typeof OurStorePriceListSchema>;

export const ListOurStorePricesQuerySchema = PaginationQuerySchema.extend({
  basket_id: z.uuid().optional().meta({
    description: 'Только позиции этой корзины.',
    example: OUR_STORE_PRICE_EXAMPLE.basket_id,
  }),
  version: z.enum(PriceVersionFilter).default(PriceVersionFilter.Active).meta({
    description:
      '`active` — только активные версии корзин (по умолчанию), `all` — включая черновики и заменённые.',
    example: PriceVersionFilter.Active,
  }),
  q: searchField('Поиск по коду и названию SKU.', 'молоко'),
});
export type ListOurStorePricesQuery = z.infer<
  typeof ListOurStorePricesQuerySchema
>;

export const OurStorePriceInputSchema = z
  .object({
    basket_item_id: z.uuid().meta({
      description: 'Строка корзины (id из состава версии корзины).',
      example: OUR_STORE_PRICE_EXAMPLE.basket_item_id,
    }),
    price: priceField('Цена на полке, сум (целое, больше 0).', 11_900),
    regular_price: priceField(
      'Регулярная цена без акции, сум; не меньше `price`. `null` или не передана — совпадает с ценой полки / неизвестна.',
      12_900,
    )
      .nullable()
      .optional(),
  })
  .refine(
    (item) => item.regular_price == null || item.regular_price >= item.price,
    {
      error: 'regular_price must be >= price',
      path: ['regular_price'],
    },
  );

export const UpsertOurStorePricesRequestSchema = z
  .object({
    items: z
      .array(OurStorePriceInputSchema)
      .min(1)
      .max(MAX_PRICES_PER_REQUEST)
      .refine(
        (items) =>
          new Set(items.map((item) => item.basket_item_id)).size ===
          items.length,
        {
          error: 'basket_item_id must be unique within the request',
        },
      )
      .meta({
        description: `Цены, 1–${MAX_PRICES_PER_REQUEST} позиций; \`basket_item_id\` не повторяются. Существующая цена обновляется, новая создаётся.`,
      }),
  })
  .meta({
    id: 'UpsertOurStorePricesRequest',
    description:
      'Массовое сохранение цен нашего магазина (идемпотентно: повтор с теми же данными ничего не меняет).',
  });
export type UpsertOurStorePricesRequest = z.infer<
  typeof UpsertOurStorePricesRequestSchema
>;

export const BasketItemIdParamSchema = z.uuid().meta({
  description: 'Строка корзины (`basket_item_id`).',
  example: OUR_STORE_PRICE_EXAMPLE.basket_item_id,
});

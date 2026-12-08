import { z } from 'zod';
import {
  paginatedResponseSchema,
  PaginationQuerySchema,
} from '../../../../common/dto/pagination.dto';
import { ChainKind, ReserveMode, StoreRole } from '../../../../common/enums';
import { BoundBasketSchema, BOUND_BASKETS_EXAMPLE } from './bound-basket.dto';
import { REGION_EXAMPLE } from '../../../regions/dto/region.dto';
import { CHAIN_EXAMPLE } from '../../chains/dto/chain.dto';
import { CITY_EXAMPLE } from '../../cities/dto/city.dto';
import {
  addressField,
  archivedAtSchema,
  booleanQuery,
  EMPTY_PATCH_MESSAGE,
  hasAnyField,
  nameField,
  searchField,
} from '../../shared/location-schemas';
import { RecordStatusQuerySchema } from '../../shared/record-status';

export const STORE_EXAMPLE = {
  id: '0194a1b2-0000-7000-8000-0000000000f2',
  chain_id: CHAIN_EXAMPLE.id,
  chain_name: CHAIN_EXAMPLE.name,
  kind: ChainKind.Chain,
  city_id: CITY_EXAMPLE.id,
  city_name_ru: CITY_EXAMPLE.name_ru,
  city_name_uz: CITY_EXAMPLE.name_uz,
  city_name_en: CITY_EXAMPLE.name_en,
  region_id: REGION_EXAMPLE.id,
  region_name_ru: REGION_EXAMPLE.name_ru,
  region_name_uz: REGION_EXAMPLE.name_uz,
  region_name_en: REGION_EXAMPLE.name_en,
  name: 'Makro Юнусабад',
  address: 'г. Ташкент, Юнусабадский р-н, ул. Амира Темура, 107',
  our_store: {
    id: '0194a1b2-0000-7000-8000-0000000000e1',
    code: 'K097',
    name: 'Korzinka Чиланзар',
  },
  role: StoreRole.Primary,
  reserve_mode: null,
  archived_at: null,
  baskets_count: 2,
} as const;

export const STORE_DETAIL_EXAMPLE = {
  ...STORE_EXAMPLE,
  baskets: BOUND_BASKETS_EXAMPLE,
} as const;

export const STORE_PAGE_EXAMPLE = {
  items: [STORE_EXAMPLE],
  meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
} as const;

export const OurStoreRefSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id нашего магазина.',
      example: STORE_EXAMPLE.our_store.id,
    }),
    code: z.string().meta({
      description: 'Код нашего магазина (`K097`).',
      example: STORE_EXAMPLE.our_store.code,
    }),
    name: z.string().meta({
      description: 'Название нашего магазина.',
      example: STORE_EXAMPLE.our_store.name,
    }),
  })
  .meta({
    id: 'OurStoreRef',
    description: 'Наш магазин в паре с маркетом конкурента.',
  });

export const StoreSchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id маркета.', example: STORE_EXAMPLE.id }),
    chain_id: z.uuid().meta({
      description: 'Сеть или базар.',
      example: STORE_EXAMPLE.chain_id,
    }),
    chain_name: z.string().meta({
      description: 'Название сети или базара.',
      example: STORE_EXAMPLE.chain_name,
    }),
    kind: z.enum(ChainKind).meta({
      description:
        'Вид сети: `chain` — сеть, `bazaar` — базар (PI базара считается к цене парного нашего магазина, ТЗ §6).',
      example: ChainKind.Chain,
    }),
    city_id: z
      .uuid()
      .meta({ description: 'Город маркета.', example: STORE_EXAMPLE.city_id }),
    city_name_ru: z.string().meta({
      description: 'Название города на русском.',
      example: STORE_EXAMPLE.city_name_ru,
    }),
    city_name_uz: z.string().meta({
      description:
        'Название города на узбекском (латиница; если перевода нет — русское название).',
      example: STORE_EXAMPLE.city_name_uz,
    }),
    city_name_en: z.string().meta({
      description:
        'Название города на английском (если перевода нет — русское название).',
      example: STORE_EXAMPLE.city_name_en,
    }),
    region_id: z.uuid().meta({
      description:
        'Регион маркета (по городу) — по нему применяется зона видимости.',
      example: STORE_EXAMPLE.region_id,
    }),
    region_name_ru: z.string().meta({
      description: 'Название региона на русском.',
      example: STORE_EXAMPLE.region_name_ru,
    }),
    region_name_uz: z.string().meta({
      description: 'Название региона на узбекском (латиница).',
      example: STORE_EXAMPLE.region_name_uz,
    }),
    region_name_en: z.string().meta({
      description: 'Название региона на английском.',
      example: STORE_EXAMPLE.region_name_en,
    }),
    name: z
      .string()
      .meta({ description: 'Название маркета.', example: STORE_EXAMPLE.name }),
    address: z.string().nullable().meta({
      description: 'Адрес; `null` — не указан.',
      example: STORE_EXAMPLE.address,
    }),
    our_store: OurStoreRefSchema.nullable().meta({
      description: 'Парный наш магазин; `null` — пары нет.',
    }),
    role: z.enum(StoreRole).meta({
      description:
        'Роль в сети и регионе: `primary` — основной, его цены идут в PI; `reserve` — резервный, только для SKU, которых нет в основном.',
      example: StoreRole.Primary,
    }),
    reserve_mode: z.enum(ReserveMode).nullable().meta({
      description:
        'Только у резервного: `full` — вся корзина каждую волну; `missing_only` — задание появляется, когда основной собран, и содержит SKU «нет в наличии» там. У основного — `null`.',
      example: null,
    }),
    archived_at: archivedAtSchema,
    baskets_count: z.int().min(0).meta({
      description:
        'Действующих корзин, привязанных к маркету (`basket_stores`).',
      example: 2,
    }),
  })
  .meta({
    id: 'Store',
    description: 'Маркет конкурента или базар. Регион определяется городом.',
  });
export type Store = z.infer<typeof StoreSchema>;

export const StoreDetailSchema = StoreSchema.extend({
  baskets: z.array(BoundBasketSchema).meta({
    description:
      'Привязанные действующие корзины. Привязкой управляет раздел корзин; здесь — только чтение.',
  }),
}).meta({ id: 'StoreDetail', description: 'Маркет с привязанными корзинами.' });
export type StoreDetail = z.infer<typeof StoreDetailSchema>;
export const StorePageSchema = paginatedResponseSchema(
  StoreSchema,
  'StorePage',
);

export const ListStoresQuerySchema = PaginationQuerySchema.extend({
  region_id: z.uuid().optional().meta({
    description: 'Регион. Чужой регион — 403 `FORBIDDEN`.',
    example: REGION_EXAMPLE.id,
  }),
  city_id: z
    .uuid()
    .optional()
    .meta({ description: 'Город.', example: CITY_EXAMPLE.id }),
  chain_id: z
    .uuid()
    .optional()
    .meta({ description: 'Сеть или базар.', example: CHAIN_EXAMPLE.id }),
  kind: z.enum(ChainKind).optional().meta({
    description: 'Вид: `chain` или `bazaar`.',
    example: ChainKind.Bazaar,
  }),
  has_pair: booleanQuery(
    '`true` — только маркеты с парным нашим магазином, `false` — без пары.',
  ),
  q: searchField('Поиск по названию маркета, адресу и названию сети.', 'юнус'),
  status: RecordStatusQuerySchema,
});
export type ListStoresQuery = z.infer<typeof ListStoresQuerySchema>;

export const CreateStoreRequestSchema = z
  .object({
    chain_id: z.uuid().meta({
      description: 'Действующая сеть или базар (id из `GET /admin/chains`).',
      example: STORE_EXAMPLE.chain_id,
    }),
    city_id: z.uuid().meta({
      description:
        'Действующий город (id из `GET /admin/cities`); определяет регион маркета.',
      example: STORE_EXAMPLE.city_id,
    }),
    name: nameField('Название маркета.', STORE_EXAMPLE.name),
    address: addressField(STORE_EXAMPLE.address).nullable().optional(),
    our_store_id: z.uuid().nullable().optional().meta({
      description:
        'Парный наш магазин (id из `GET /admin/our-stores`), в том же регионе; `null` или не передан — без пары.',
      example: STORE_EXAMPLE.our_store.id,
    }),
  })
  .meta({
    id: 'CreateStoreRequest',
    description: 'Новый маркет конкурента или базар.',
  });
export type CreateStoreRequest = z.infer<typeof CreateStoreRequestSchema>;

export const UpdateStoreRequestSchema = CreateStoreRequestSchema.omit({
  our_store_id: true,
})
  .partial()
  .refine(hasAnyField, { error: EMPTY_PATCH_MESSAGE })
  .meta({
    id: 'UpdateStoreRequest',
    description:
      'Изменение маркета: только меняемые поля; `address: null` очищает адрес. Пара меняется отдельно: `PUT`/`DELETE /admin/stores/{id}/our-store`. При смене города пара должна остаться в том же регионе.',
  });
export type UpdateStoreRequest = z.infer<typeof UpdateStoreRequestSchema>;

export const PairStoreRequestSchema = z
  .object({
    our_store_id: z.uuid().meta({
      description:
        'Наш магазин для пары; действующий и в том же регионе, что маркет.',
      example: STORE_EXAMPLE.our_store.id,
    }),
  })
  .meta({
    id: 'PairStoreRequest',
    description: 'Пара «наш магазин — маркет конкурента».',
  });
export type PairStoreRequest = z.infer<typeof PairStoreRequestSchema>;

export const StoreIdParamSchema = z
  .uuid()
  .meta({ description: 'Id маркета.', example: STORE_EXAMPLE.id });

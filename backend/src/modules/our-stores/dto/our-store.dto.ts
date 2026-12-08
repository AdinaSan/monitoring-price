import { z } from 'zod';
import {
  paginatedResponseSchema,
  PaginationQuerySchema,
} from '../../../common/dto/pagination.dto';
import { ChainKind } from '../../../common/enums';
import { REGION_EXAMPLE } from '../../regions/dto/region.dto';
import { CITY_EXAMPLE } from '../../locations/cities/dto/city.dto';
import {
  addressField,
  archivedAtSchema,
  booleanQuery,
  EMPTY_PATCH_MESSAGE,
  hasAnyField,
  LOCATION_LIMITS,
  nameField,
  searchField,
} from '../../locations/shared/location-schemas';
import { RecordStatusQuerySchema } from '../../locations/shared/record-status';

const OUR_STORE_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{1,15}$/;

export const OUR_STORE_EXAMPLE = {
  id: '0194a1b2-0000-7000-8000-0000000000e1',
  code: 'K097',
  name: 'Korzinka Чиланзар',
  city_id: CITY_EXAMPLE.id,
  city_name_ru: CITY_EXAMPLE.name_ru,
  city_name_uz: CITY_EXAMPLE.name_uz,
  city_name_en: CITY_EXAMPLE.name_en,
  region_id: REGION_EXAMPLE.id,
  region_name_ru: REGION_EXAMPLE.name_ru,
  region_name_uz: REGION_EXAMPLE.name_uz,
  region_name_en: REGION_EXAMPLE.name_en,
  address: 'г. Ташкент, ул. Бунёдкор, 12',
  archived_at: null,
  paired_stores_count: 2,
  prices_count: 40,
} as const;

export const PAIRED_STORE_EXAMPLE = {
  id: '0194a1b2-0000-7000-8000-0000000000f1',
  name: 'Чиланзарский базар',
  chain_name: 'Чиланзарский базар',
  kind: ChainKind.Bazaar,
} as const;

export const OUR_STORE_DETAIL_EXAMPLE = {
  ...OUR_STORE_EXAMPLE,
  paired_stores: [PAIRED_STORE_EXAMPLE],
} as const;

export const OUR_STORE_PAGE_EXAMPLE = {
  items: [OUR_STORE_EXAMPLE],
  meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
} as const;

export const OurStoreSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id нашего магазина.',
      example: OUR_STORE_EXAMPLE.id,
    }),
    code: z.string().meta({
      description:
        'Код магазина латиницей (`K097`); уникален среди всех наших магазинов.',
      example: 'K097',
    }),
    name: z.string().meta({
      description: 'Название магазина.',
      example: OUR_STORE_EXAMPLE.name,
    }),
    city_id: z.uuid().meta({
      description: 'Город магазина; регион магазина определяется по нему.',
      example: OUR_STORE_EXAMPLE.city_id,
    }),
    city_name_ru: z.string().meta({
      description: 'Название города на русском.',
      example: OUR_STORE_EXAMPLE.city_name_ru,
    }),
    city_name_uz: z.string().meta({
      description:
        'Название города на узбекском (латиница; если перевода нет — русское название).',
      example: OUR_STORE_EXAMPLE.city_name_uz,
    }),
    city_name_en: z.string().meta({
      description:
        'Название города на английском (если перевода нет — русское название).',
      example: OUR_STORE_EXAMPLE.city_name_en,
    }),
    region_id: z.uuid().meta({
      description: 'Регион магазина (по городу).',
      example: OUR_STORE_EXAMPLE.region_id,
    }),
    region_name_ru: z.string().meta({
      description: 'Название региона на русском.',
      example: OUR_STORE_EXAMPLE.region_name_ru,
    }),
    region_name_uz: z.string().meta({
      description: 'Название региона на узбекском (латиница).',
      example: OUR_STORE_EXAMPLE.region_name_uz,
    }),
    region_name_en: z.string().meta({
      description: 'Название региона на английском.',
      example: OUR_STORE_EXAMPLE.region_name_en,
    }),
    address: z.string().nullable().meta({
      description: 'Адрес; `null` — не указан.',
      example: OUR_STORE_EXAMPLE.address,
    }),
    archived_at: archivedAtSchema,
    paired_stores_count: z.int().min(0).meta({
      description:
        'Действующих маркетов и базаров конкурентов, парных этому магазину.',
      example: 2,
    }),
    prices_count: z.int().min(0).meta({
      description:
        'Позиций корзин с ценой этого магазина (`our_store_prices`).',
      example: 40,
    }),
  })
  .meta({
    id: 'OurStore',
    description:
      'Наш магазин Korzinka (K097, K083, K102…): у каждого свои цены для First Price и парные маркеты конкурентов.',
  });
export type OurStore = z.infer<typeof OurStoreSchema>;

export const PairedStoreSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id маркета конкурента.',
      example: PAIRED_STORE_EXAMPLE.id,
    }),
    name: z.string().meta({
      description: 'Название маркета.',
      example: PAIRED_STORE_EXAMPLE.name,
    }),
    chain_name: z.string().meta({
      description: 'Название сети или базара.',
      example: PAIRED_STORE_EXAMPLE.chain_name,
    }),
    kind: z.enum(ChainKind).meta({
      description: 'Вид: `chain` — сеть, `bazaar` — базар.',
      example: ChainKind.Bazaar,
    }),
  })
  .meta({
    id: 'PairedStore',
    description: 'Маркет конкурента в паре с нашим магазином.',
  });

export const OurStoreDetailSchema = OurStoreSchema.extend({
  paired_stores: z.array(PairedStoreSchema).meta({
    description:
      'Действующие маркеты и базары, парные этому магазину. PI базара считается к цене этого магазина (ТЗ §6).',
  }),
}).meta({
  id: 'OurStoreDetail',
  description: 'Наш магазин с парными маркетами конкурентов.',
});
export type OurStoreDetail = z.infer<typeof OurStoreDetailSchema>;
export const OurStorePageSchema = paginatedResponseSchema(
  OurStoreSchema,
  'OurStorePage',
);

export const ListOurStoresQuerySchema = PaginationQuerySchema.extend({
  region_id: z.uuid().optional().meta({
    description: 'Регион. Чужой регион — 403 `FORBIDDEN`.',
    example: REGION_EXAMPLE.id,
  }),
  city_id: z
    .uuid()
    .optional()
    .meta({ description: 'Город.', example: CITY_EXAMPLE.id }),
  has_pairs: booleanQuery(
    '`true` — только магазины, у которых есть парные маркеты; `false` — без пар.',
  ),
  q: searchField(
    'Поиск по коду и названию, подстрока без учёта регистра.',
    'k09',
  ),
  status: RecordStatusQuerySchema,
});
export type ListOurStoresQuery = z.infer<typeof ListOurStoresQuerySchema>;

export const CreateOurStoreRequestSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(OUR_STORE_CODE_PATTERN)
      .meta({
        description: `Код латиницей и цифрами, ${LOCATION_LIMITS.CODE_MIN_LENGTH}–${LOCATION_LIMITS.CODE_MAX_LENGTH} символов, приводится к верхнему регистру (кириллица не принимается). Занят — 409 \`LOCATION_NAME_TAKEN\`.`,
        example: 'K097',
      }),
    name: nameField('Название магазина.', 'Korzinka Чиланзар'),
    city_id: z.uuid().meta({
      description: 'Действующий город (id из `GET /admin/cities`).',
      example: CITY_EXAMPLE.id,
    }),
    address: addressField('г. Ташкент, ул. Бунёдкор, 12').nullable().optional(),
  })
  .meta({ id: 'CreateOurStoreRequest', description: 'Новый наш магазин.' });
export type CreateOurStoreRequest = z.infer<typeof CreateOurStoreRequestSchema>;

export const UpdateOurStoreRequestSchema = CreateOurStoreRequestSchema.partial()
  .refine(hasAnyField, { error: EMPTY_PATCH_MESSAGE })
  .meta({
    id: 'UpdateOurStoreRequest',
    description:
      'Изменение магазина: только меняемые поля. `address: null` очищает адрес. Новый город должен быть в регионе всех парных маркетов, иначе 422 `STORE_PAIR_REGION_MISMATCH`.',
  });
export type UpdateOurStoreRequest = z.infer<typeof UpdateOurStoreRequestSchema>;

export const OurStoreIdParamSchema = z
  .uuid()
  .meta({ description: 'Id нашего магазина.', example: OUR_STORE_EXAMPLE.id });

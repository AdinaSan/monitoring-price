import { z } from 'zod';
import {
  paginatedResponseSchema,
  PaginationQuerySchema,
} from '../../../../common/dto/pagination.dto';
import { REGION_EXAMPLE } from '../../../regions/dto/region.dto';
import {
  CHAIN_EXAMPLE,
  ChainKindSchema,
  ChainSchema,
} from '../../chains/dto/chain.dto';
import { booleanQuery, searchField } from '../../shared/location-schemas';
import { RecordStatusQuerySchema } from '../../shared/record-status';
import { STORE_EXAMPLE, StoreSchema } from '../../stores/dto/store.dto';

/** Маркетов одного конкурента в ответе; остальные — фильтром или поиском. */
export const COMPETITOR_STORES_LIMIT = 100;

export const COMPETITOR_EXAMPLE = {
  ...CHAIN_EXAMPLE,
  stores_matched: 1,
  stores: [STORE_EXAMPLE],
  primary_regions: [
    {
      region_id: REGION_EXAMPLE.id,
      region_name_ru: REGION_EXAMPLE.name_ru,
      region_name_uz: REGION_EXAMPLE.name_uz,
      region_name_en: REGION_EXAMPLE.name_en,
      stores_count: 1,
    },
  ],
} as const;

export const COMPETITOR_PAGE_EXAMPLE = {
  items: [COMPETITOR_EXAMPLE],
  meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
} as const;

export const CompetitorPrimaryRegionSchema = z
  .object({
    region_id: z.uuid().meta({
      description: 'Регион, где у конкурента есть действующий основной маркет.',
      example: REGION_EXAMPLE.id,
    }),
    region_name_ru: z.string().meta({
      description: 'Название региона на русском.',
      example: REGION_EXAMPLE.name_ru,
    }),
    region_name_uz: z.string().meta({
      description: 'Название региона на узбекском (латиница).',
      example: REGION_EXAMPLE.name_uz,
    }),
    region_name_en: z.string().meta({
      description: 'Название региона на английском.',
      example: REGION_EXAMPLE.name_en,
    }),
    stores_count: z.int().min(1).meta({
      description:
        'Действующих основных маркетов в регионе. Больше 1 у сети без `prices_differ` — старые данные, созданные до правила: экран просит выбрать один (`PUT /admin/stores/{id}/role`).',
      example: 1,
    }),
  })
  .meta({
    id: 'CompetitorPrimaryRegion',
    description: 'Регион с основным маркетом конкурента.',
  });

export const CompetitorSchema = ChainSchema.extend({
  stores_matched: z
    .int()
    .min(0)
    .meta({
      description: `Маркетов конкурента, подходящих под фильтры запроса и зону видимости. Может быть больше длины \`stores\`: в ответе не больше ${COMPETITOR_STORES_LIMIT} маркетов конкурента.`,
      example: 1,
    }),
  stores: z.array(StoreSchema).meta({
    description: `Маркеты под фильтры, первые ${COMPETITOR_STORES_LIMIT} (регион, название). Если название конкурента подходит под \`q\` — все его маркеты.`,
  }),
  primary_regions: z.array(CompetitorPrimaryRegionSchema).meta({
    description:
      'Регионы зоны видимости, где основной маркет уже есть, — независимо от фильтров. Новый маркет в таком регионе станет запасным (кроме сети с `prices_differ`).',
  }),
}).meta({
  id: 'Competitor',
  description: 'Конкурент (сеть или базар) со своими маркетами.',
});
export type Competitor = z.infer<typeof CompetitorSchema>;

export const CompetitorPageSchema = paginatedResponseSchema(
  CompetitorSchema,
  'CompetitorPage',
);

export const ListCompetitorsQuerySchema = PaginationQuerySchema.extend({
  region_id: z.uuid().optional().meta({
    description:
      'Только маркеты региона; конкуренты без маркетов в нём не показываются. Чужой регион — 403 `FORBIDDEN`.',
    example: REGION_EXAMPLE.id,
  }),
  kind: ChainKindSchema.optional(),
  has_pair: booleanQuery(
    '`true` — только маркеты с парным нашим магазином, `false` — без пары.',
  ),
  q: searchField(
    'Поиск по названию конкурента, названию и адресу маркета, подстрока без учёта регистра.',
    'юнус',
  ),
  status: RecordStatusQuerySchema,
});
export type ListCompetitorsQuery = z.infer<typeof ListCompetitorsQuerySchema>;

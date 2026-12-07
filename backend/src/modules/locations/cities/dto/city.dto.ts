import { z } from 'zod';
import {
  paginatedResponseSchema,
  PaginationQuerySchema,
} from '../../../../common/dto/pagination.dto';
import { REGION_EXAMPLE } from '../../../regions/dto/region.dto';
import {
  archivedAtSchema,
  EMPTY_PATCH_MESSAGE,
  hasAnyField,
  nameField,
  searchField,
} from '../../shared/location-schemas';
import { RecordStatusQuerySchema } from '../../shared/record-status';

export const CITY_EXAMPLE = {
  id: '0194a1b2-0000-7000-8000-0000000000c1',
  region_id: REGION_EXAMPLE.id,
  region_name_ru: REGION_EXAMPLE.name_ru,
  name_ru: 'Ташкент',
  name_uz: 'Toshkent',
  name_en: 'Tashkent',
  archived_at: null,
  stores_count: 24,
  our_stores_count: 3,
} as const;

export const CITY_PAGE_EXAMPLE = {
  items: [CITY_EXAMPLE],
  meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
} as const;

export const CitySchema = z
  .object({
    id: z.uuid().meta({ description: 'Id города.', example: CITY_EXAMPLE.id }),
    region_id: z.uuid().meta({
      description: 'Регион города (после создания не меняется).',
      example: CITY_EXAMPLE.region_id,
    }),
    region_name_ru: z.string().meta({
      description: 'Название региона на русском — для таблицы.',
      example: CITY_EXAMPLE.region_name_ru,
    }),
    name_ru: z.string().meta({
      description:
        'Название на русском; уникально среди действующих городов региона.',
      example: 'Ташкент',
    }),
    name_uz: z.string().nullable().meta({
      description:
        'Название на узбекском; `null` — перевода нет, показывайте `name_ru`.',
      example: 'Toshkent',
    }),
    name_en: z.string().nullable().meta({
      description: 'Название на английском; `null` — перевода нет.',
      example: 'Tashkent',
    }),
    archived_at: archivedAtSchema,
    stores_count: z.int().min(0).meta({
      description: 'Действующих маркетов конкурентов в городе.',
      example: 24,
    }),
    our_stores_count: z.int().min(0).meta({
      description: 'Действующих наших магазинов в городе.',
      example: 3,
    }),
  })
  .meta({
    id: 'City',
    description:
      'Город региона; маркеты привязаны к городу, регион маркета определяется по нему.',
  });

export type City = z.infer<typeof CitySchema>;
export const CityPageSchema = paginatedResponseSchema(CitySchema, 'CityPage');

export const ListCitiesQuerySchema = PaginationQuerySchema.extend({
  region_id: z.uuid().optional().meta({
    description: 'Города региона. Менеджер: чужой регион — 403 `FORBIDDEN`.',
    example: REGION_EXAMPLE.id,
  }),
  q: searchField(
    'Поиск по названию (RU/UZ/EN), подстрока без учёта регистра.',
    'ташк',
  ),
  status: RecordStatusQuerySchema,
});
export type ListCitiesQuery = z.infer<typeof ListCitiesQuerySchema>;

const optionalTranslation = (description: string, example: string) =>
  nameField(description, example).nullable().optional();

export const CreateCityRequestSchema = z
  .object({
    region_id: z.uuid().meta({
      description: 'Регион (id из `GET /admin/regions`), действующий.',
      example: REGION_EXAMPLE.id,
    }),
    name_ru: nameField(
      'Название на русском. Дубль в регионе — 409 `LOCATION_NAME_TAKEN`.',
      'Ташкент',
    ),
    name_uz: optionalTranslation(
      'Название на узбекском (латиница); необязательно.',
      'Toshkent',
    ),
    name_en: optionalTranslation(
      'Название на английском; необязательно.',
      'Tashkent',
    ),
  })
  .meta({ id: 'CreateCityRequest', description: 'Новый город региона.' });
export type CreateCityRequest = z.infer<typeof CreateCityRequestSchema>;

export const UpdateCityRequestSchema = CreateCityRequestSchema.omit({
  region_id: true,
})
  .partial()
  .refine(hasAnyField, { error: EMPTY_PATCH_MESSAGE })
  .meta({
    id: 'UpdateCityRequest',
    description:
      'Изменение города: только поля, которые меняются. `null` в переводе очищает его. Регион не меняется.',
  });
export type UpdateCityRequest = z.infer<typeof UpdateCityRequestSchema>;

export const CityIdParamSchema = z
  .uuid()
  .meta({ description: 'Id города.', example: CITY_EXAMPLE.id });

import { z } from 'zod';
import {
  archivedAtSchema,
  EMPTY_PATCH_MESSAGE,
  hasAnyField,
  nameField,
} from '../../locations/shared/location-schemas';
import { RecordStatusQuerySchema } from '../../locations/shared/record-status';
import { REGION_EXAMPLE } from './region.dto';

const REGION_CODE_PATTERN = /^[A-Z]{2}-[A-Z0-9]{1,3}$/;
const count = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

export const REGION_ADMIN_EXAMPLE = {
  ...REGION_EXAMPLE,
  code: 'UZ-TK',
  sort_order: 1,
  archived_at: null,
  stores_count: 24,
  cities_count: 1,
  our_stores_count: 3,
} as const;

export const RegionAdminSchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id региона.', example: REGION_EXAMPLE.id }),
    code: z.string().meta({
      description:
        'Код региона по ISO 3166-2:UZ; уникален среди всех регионов.',
      example: 'UZ-TK',
    }),
    name_ru: z.string().meta({
      description: 'Название на русском.',
      example: REGION_EXAMPLE.name_ru,
    }),
    name_uz: z.string().meta({
      description: 'Название на узбекском (латиница).',
      example: REGION_EXAMPLE.name_uz,
    }),
    name_en: z.string().meta({
      description: 'Название на английском.',
      example: REGION_EXAMPLE.name_en,
    }),
    sort_order: z.int().meta({
      description:
        'Порядок в списках и фильтрах (меньше — выше); г. Ташкент первым.',
      example: 1,
    }),
    archived_at: archivedAtSchema,
    stores_count: count(
      'Действующих маркетов конкурентов и базаров в регионе. Регион без маркетов фронтенд показывает в группе «Без маркетов» выбора региона.',
      24,
    ),
    cities_count: count('Действующих городов региона.', 1),
    our_stores_count: count(
      'Действующих наших магазинов Korzinka в регионе.',
      3,
    ),
  })
  .meta({
    id: 'RegionAdmin',
    description:
      'Регион со счётчиками для настроек «Маркеты и регионы» и выбора региона.',
  });

export type RegionAdmin = z.infer<typeof RegionAdminSchema>;

export const RegionAdminListSchema = z
  .object({
    items: z.array(RegionAdminSchema).meta({
      description: 'Регионы в порядке показа (`sort_order`, затем название).',
    }),
  })
  .meta({
    id: 'RegionAdminList',
    description: 'Регионы в зоне видимости пользователя.',
  });

export type RegionAdminList = z.infer<typeof RegionAdminListSchema>;

export const ListRegionsQuerySchema = z.object({
  status: RecordStatusQuerySchema,
});
export type ListRegionsQuery = z.infer<typeof ListRegionsQuerySchema>;

export const CreateRegionRequestSchema = z
  .object({
    code: z.string().trim().toUpperCase().regex(REGION_CODE_PATTERN).meta({
      description:
        'Код ISO 3166-2:UZ, например `UZ-TK`; приводится к верхнему регистру. Занят — 409 `REGION_CODE_TAKEN`.',
      example: 'UZ-SA',
    }),
    name_ru: nameField('Название на русском.', 'Самаркандская обл.'),
    name_uz: nameField('Название на узбекском (латиница).', 'Samarqand v.'),
    name_en: nameField('Название на английском.', 'Samarkand region'),
    sort_order: z.int().min(0).optional().meta({
      description: 'Порядок показа; не задан — в конец списка.',
      example: 2,
    }),
  })
  .meta({ id: 'CreateRegionRequest', description: 'Новый регион.' });

export type CreateRegionRequest = z.infer<typeof CreateRegionRequestSchema>;

export const UpdateRegionRequestSchema = CreateRegionRequestSchema.partial()
  .refine(hasAnyField, { error: EMPTY_PATCH_MESSAGE })
  .meta({
    id: 'UpdateRegionRequest',
    description:
      'Изменение региона: передайте только меняемые поля (хотя бы одно).',
  });

export type UpdateRegionRequest = z.infer<typeof UpdateRegionRequestSchema>;

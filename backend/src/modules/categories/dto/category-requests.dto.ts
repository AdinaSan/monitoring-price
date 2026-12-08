import { IdsQuerySchema } from '../../../common/dto/id-list.dto';
import { z } from 'zod';
import { ArchiveFilterSchema } from '../../../common/dto/archive-filter.dto';
import { PaginationQuerySchema } from '../../../common/dto/pagination.dto';
import { CATEGORY_LIMITS } from '../categories.constants';
import { CATEGORY_ID_EXAMPLE, ProductGroupSchema } from './category.dto';

const sapCode = () =>
  z.string().trim().min(1).max(CATEGORY_LIMITS.SAP_CODE_MAX_LENGTH);
const name = () =>
  z.string().trim().min(1).max(CATEGORY_LIMITS.NAME_MAX_LENGTH);

export const CategoryIdParamSchema = z.uuid().meta({
  description: 'Id категории.',
  example: CATEGORY_ID_EXAMPLE,
});

export const ListCategoriesQuerySchema = PaginationQuerySchema.extend({
  q: z
    .string()
    .trim()
    .min(1)
    .max(CATEGORY_LIMITS.SEARCH_MAX_LENGTH)
    .optional()
    .meta({
      description:
        'Поиск по названию (любой язык) и коду SAP: подстрока без учёта регистра.',
      example: 'молоч',
    }),
  product_group: ProductGroupSchema.optional().meta({
    description: 'Фильтр по группе PI.',
  }),
  archive: ArchiveFilterSchema,
  ids: IdsQuerySchema,
});

export type ListCategoriesQuery = z.infer<typeof ListCategoriesQuerySchema>;

export const CreateCategoryRequestSchema = z
  .object({
    sap_code: sapCode()
      .nullable()
      .default(null)
      .meta({
        description: `Код SAP, до ${CATEGORY_LIMITS.SAP_CODE_MAX_LENGTH} символов; уникален (409 \`CATALOG_CODE_TAKEN\`). \`null\` — без кода.`,
        example: '10101',
      }),
    name_ru: name().meta({
      description: `Название на русском, до ${CATEGORY_LIMITS.NAME_MAX_LENGTH} символов.`,
      example: 'Молочное',
    }),
    name_uz: name().nullable().default(null).meta({
      description: 'Название на узбекском; `null` — не задано.',
      example: 'Sut mahsulotlari',
    }),
    name_en: name().nullable().default(null).meta({
      description: 'Название на английском; `null` — не задано.',
      example: 'Dairy',
    }),
    product_group: ProductGroupSchema.nullable().default(null).meta({
      description: 'Группа PI; `null` — не задана.',
    }),
  })
  .meta({ id: 'CreateCategoryRequest', description: 'Новая категория.' });

export type CreateCategoryRequest = z.infer<typeof CreateCategoryRequestSchema>;

export const UpdateCategoryRequestSchema = z
  .object({
    sap_code: sapCode().nullable().optional().meta({
      description: 'Новый код SAP; `null` — убрать код.',
      example: '10101',
    }),
    name_ru: name()
      .optional()
      .meta({ description: 'Название на русском.', example: 'Молочное' }),
    name_uz: name().nullable().optional().meta({
      description: 'Название на узбекском; `null` — очистить.',
      example: 'Sut mahsulotlari',
    }),
    name_en: name().nullable().optional().meta({
      description: 'Название на английском; `null` — очистить.',
      example: 'Dairy',
    }),
    product_group: ProductGroupSchema.nullable()
      .optional()
      .meta({ description: 'Группа PI; `null` — очистить.' }),
  })
  .meta({
    id: 'UpdateCategoryRequest',
    description:
      'Изменения категории: переданные поля заменяются, остальные не меняются.',
  });

export type UpdateCategoryRequest = z.infer<typeof UpdateCategoryRequestSchema>;

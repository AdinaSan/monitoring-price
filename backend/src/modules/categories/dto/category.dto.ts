import { z } from 'zod';
import { paginatedResponseSchema } from '../../../common/dto/pagination.dto';
import { ProductGroup } from '../../../common/enums';

const datetime = () => z.iso.datetime({ offset: true });

export const CATEGORY_ID_EXAMPLE = '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a71';

export const ProductGroupSchema = z.enum(ProductGroup).meta({
  id: 'ProductGroup',
  description:
    'Группа для разрезов PI: `dry` — бакалея, `non_food` — непродовольственные, `fresh` — свежее.',
  example: ProductGroup.Dry,
});

export const CategorySchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id категории.', example: CATEGORY_ID_EXAMPLE }),
    sap_code: z.string().nullable().meta({
      description:
        'Код категории в SAP (префикс SAP-кода товара); уникален среди всех категорий, включая архивные. `null` — категория без кода SAP.',
      example: '10101',
    }),
    name_ru: z
      .string()
      .meta({ description: 'Название на русском.', example: 'Молочное' }),
    name_uz: z.string().nullable().meta({
      description: 'Название на узбекском (латиница); `null` — не задано.',
      example: 'Sut mahsulotlari',
    }),
    name_en: z.string().nullable().meta({
      description: 'Название на английском; `null` — не задано.',
      example: 'Dairy',
    }),
    product_group: ProductGroupSchema.nullable().meta({
      description: 'Группа PI; `null` — группа не задана.',
    }),
    sku_count: z.int().min(0).meta({
      description: 'Сколько действующих (не архивных) SKU в категории.',
      example: 42,
    }),
    archived_at: datetime().nullable().meta({
      description: 'Когда архивирована; `null` — категория действует.',
      example: null,
    }),
    created_at: datetime().meta({
      description: 'Когда создана.',
      example: '2026-11-02T06:00:00.000Z',
    }),
    updated_at: datetime().meta({
      description: 'Когда изменена.',
      example: '2026-12-01T11:12:00.000Z',
    }),
  })
  .meta({ id: 'Category', description: 'Категория товаров справочника.' });

export type Category = z.infer<typeof CategorySchema>;

export const CategoryPageSchema = paginatedResponseSchema(
  CategorySchema,
  'CategoryPage',
);

export const CATEGORY_EXAMPLE: Category = {
  id: CATEGORY_ID_EXAMPLE,
  sap_code: '10101',
  name_ru: 'Молочное',
  name_uz: 'Sut mahsulotlari',
  name_en: 'Dairy',
  product_group: ProductGroup.Fresh,
  sku_count: 42,
  archived_at: null,
  created_at: '2026-11-02T06:00:00.000Z',
  updated_at: '2026-12-01T11:12:00.000Z',
};

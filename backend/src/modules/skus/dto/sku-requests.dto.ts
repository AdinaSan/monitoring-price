import { z } from 'zod';
import { ArchiveFilterSchema } from '../../../common/dto/archive-filter.dto';
import { IdsQuerySchema } from '../../../common/dto/id-list.dto';
import { PaginationQuerySchema } from '../../../common/dto/pagination.dto';
import { ProductGroupSchema } from '../../categories/dto/category.dto';
import { isPackConsistent } from '../sku-rules';
import { SKU_LIMITS } from '../skus.constants';
import { SKU_ID_EXAMPLE, SkuSourceSchema } from './sku.dto';
import {
  PackUnitSchema,
  SkuBrandSchema,
  SkuEanSchema,
  SkuKmNumberSchema,
  SkuNameSchema,
  SkuPackQtySchema,
  SkuSetsInputSchema,
  SkuSpecSchema,
} from './sku-fields.schemas';

export const SkuIdParamSchema = z.uuid().meta({
  description: 'Id SKU.',
  example: SKU_ID_EXAMPLE,
});

export enum SkuSortField {
  Name = 'name',
  Code = 'code',
  CreatedAt = 'created_at',
  UpdatedAt = 'updated_at',
}

export enum SortOrder {
  Asc = 'asc',
  Desc = 'desc',
}

/** Фильтр справочника по набору: один из наборов или «без набора». */
export enum SkuSetFilter {
  Kvi = 'kvi',
  Skvi = 'skvi',
  Top = 'top',
  FirstPrice = 'first_price',
  /** SKU, которые не входят ни в один набор. */
  None = 'none',
}

export const SkuSetFilterSchema = z.enum(SkuSetFilter).meta({
  id: 'SkuSetFilter',
  description:
    'Фильтр по набору: `kvi`, `skvi`, `top`, `first_price` — SKU, входящие в этот набор (в том числе вместе с другими); `none` — SKU без набора.',
  example: SkuSetFilter.Kvi,
});

export const ListSkusQuerySchema = PaginationQuerySchema.extend({
  q: z
    .string()
    .trim()
    .min(1)
    .max(SKU_LIMITS.SEARCH_MAX_LENGTH)
    .optional()
    .meta({
      description:
        'Поиск по наименованию, коду (SAP или `M-…`) и штрихкоду: подстрока без учёта регистра.',
      example: 'молоко',
    }),
  category_id: z.uuid().optional().meta({
    description: 'Только SKU этой категории.',
  }),
  product_group: ProductGroupSchema.optional().meta({
    description: 'Только SKU категорий этой группы PI.',
  }),
  source: SkuSourceSchema.optional().meta({
    description: 'Фильтр по источнику (вкладка «Ручные» — `manual`).',
  }),
  set: SkuSetFilterSchema.optional().meta({
    description:
      'Набор SKU: `kvi`, `skvi`, `top`, `first_price` — входящие в набор; `none` — без набора.',
  }),
  has_ean: z.stringbool().optional().meta({
    description:
      '`false` — только без штрихкода (вкладка «Без штрихкода»), `true` — только со штрихкодом.',
    example: false,
  }),
  in_baskets: z.stringbool().optional().meta({
    description:
      '`true` — только SKU, состоящие хотя бы в одной действующей (не архивной) корзине в её активной версии; `false` — только не входящие ни в одну корзину.',
    example: true,
  }),
  archive: ArchiveFilterSchema,
  ids: IdsQuerySchema,
  sort: z.enum(SkuSortField).default(SkuSortField.Name).meta({
    description: 'Поле сортировки; по умолчанию наименование.',
    example: SkuSortField.Name,
  }),
  order: z.enum(SortOrder).default(SortOrder.Asc).meta({
    description: 'Направление сортировки: `asc` или `desc`.',
    example: SortOrder.Asc,
  }),
});

export type ListSkusQuery = z.infer<typeof ListSkusQuerySchema>;

const PACK_MESSAGE = 'pack_qty и pack_unit задаются только вместе';

const optionalFields = {
  category_id: z.uuid().nullable().meta({
    description:
      'Id действующей категории; `null` — без категории. Архивная или несуществующая — 422.',
    example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
  }),
  brand: SkuBrandSchema.nullable().meta({
    description: 'Бренд; `null` — без бренда.',
  }),
  pack_qty: SkuPackQtySchema.nullable(),
  pack_unit: PackUnitSchema.nullable(),
  spec: SkuSpecSchema.nullable(),
  ean: SkuEanSchema.nullable(),
  km_number: SkuKmNumberSchema.nullable(),
};

export const CreateSkuRequestSchema = z
  .object({
    name: SkuNameSchema,
    category_id: optionalFields.category_id.default(null),
    brand: optionalFields.brand.default(null),
    pack_qty: optionalFields.pack_qty.default(null),
    pack_unit: optionalFields.pack_unit.default(null),
    spec: optionalFields.spec.default(null),
    ean: optionalFields.ean.default(null),
    km_number: optionalFields.km_number.default(null),
    sets: SkuSetsInputSchema.default([]),
  })
  .refine((value) => isPackConsistent(value.pack_qty, value.pack_unit), {
    error: PACK_MESSAGE,
    path: ['pack_unit'],
  })
  .meta({
    id: 'CreateSkuRequest',
    description:
      'Новый SKU без кода SAP (источник `manual`): код `M-NNNNNN` присваивается сервером.',
  });

export type CreateSkuRequest = z.infer<typeof CreateSkuRequestSchema>;

export const UpdateSkuRequestSchema = z
  .object({
    name: SkuNameSchema.optional(),
    category_id: optionalFields.category_id.optional(),
    brand: optionalFields.brand.optional(),
    pack_qty: optionalFields.pack_qty.optional(),
    pack_unit: optionalFields.pack_unit.optional(),
    spec: optionalFields.spec.optional(),
    ean: optionalFields.ean.optional(),
    km_number: optionalFields.km_number.optional(),
    sets: SkuSetsInputSchema.optional(),
  })
  .meta({
    id: 'UpdateSkuRequest',
    description:
      'Изменения SKU: переданные поля заменяются, `null` очищает необязательное поле. Код и источник не меняются. Фасовка проверяется по итоговой паре «количество + единица».',
  });

export type UpdateSkuRequest = z.infer<typeof UpdateSkuRequestSchema>;

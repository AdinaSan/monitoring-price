import { z } from 'zod';
import { paginatedResponseSchema } from '../../../common/dto/pagination.dto';
import {
  PackUnit,
  ProductGroup,
  SkuSet,
  SkuSource,
} from '../../../common/enums';
import { ProductGroupSchema } from '../../categories/dto/category.dto';
import { PackUnitSchema, SkuSetSchema } from './sku-fields.schemas';

const datetime = () => z.iso.datetime({ offset: true });

export const SKU_ID_EXAMPLE = '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a81';

export const SkuSourceSchema = z.enum(SkuSource).meta({
  id: 'SkuSource',
  description:
    'Источник карточки: `sap` — синхронизация с SAP (этап 2), `xlsx` — загрузка справочника, `manual` — добавлена вручную (код `M-NNNNNN`).',
  example: SkuSource.Xlsx,
});

export const SkuCategoryRefSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id категории.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    sap_code: z
      .string()
      .nullable()
      .meta({ description: 'Код SAP категории.', example: '10101' }),
    name_ru: z.string().meta({ description: 'Название.', example: 'Молочное' }),
    product_group: ProductGroupSchema.nullable().meta({
      description: 'Группа PI категории.',
    }),
  })
  .meta({ id: 'SkuCategoryRef', description: 'Категория SKU (кратко).' });

export const SkuSchema = z
  .object({
    id: z.uuid().meta({ description: 'Id SKU.', example: SKU_ID_EXAMPLE }),
    code: z.string().meta({
      description:
        'Код SAP (`101010102-00005`) или ручной код `M-000123`. Уникален навсегда, в том числе среди архивных.',
      example: '101010102-00005',
    }),
    source: SkuSourceSchema,
    name: z
      .string()
      .meta({ description: 'Наименование.', example: 'Молоко 2,5% 1 л' }),
    category: SkuCategoryRefSchema.nullable().meta({
      description: 'Категория; `null` — не задана.',
    }),
    brand: z
      .string()
      .nullable()
      .meta({ description: 'Бренд; `null` — без бренда.', example: 'Nestlé' }),
    pack_qty: z.number().nullable().meta({
      description:
        'Количество в упаковке в единицах `pack_unit`; `null` — фасовка не задана.',
      example: 1,
    }),
    pack_unit: PackUnitSchema.nullable().meta({
      description: 'Единица фасовки; `null` вместе с `pack_qty`.',
    }),
    spec: z.string().nullable().meta({
      description: '«Что искать» для оператора; `null` — не задано.',
      example: null,
    }),
    ean: z.string().nullable().meta({
      description:
        'Штрихкод EAN-8/13; `null` — нет (сканер такой товар не найдёт).',
      example: '4780012345011',
    }),
    km_number: z.int().nullable().meta({
      description: 'Номер категории (колонка «КМ» в Excel); `null` — не задан.',
      example: 3,
    }),
    sets: z.array(SkuSetSchema).meta({
      description:
        'Наборы, в которые входит SKU (по ним собирается состав регулярных корзин); пустой список — ни в одном.',
      example: [SkuSet.Kvi, SkuSet.FirstPrice],
    }),
    baskets_count: z.int().min(0).meta({
      description:
        'В скольких действующих (не архивных) корзинах SKU состоит в активной версии; `0` — ни в одной.',
      example: 2,
    }),
    archived_at: datetime().nullable().meta({
      description: 'Когда архивирован; `null` — SKU действует.',
      example: null,
    }),
    created_at: datetime().meta({
      description: 'Когда создан.',
      example: '2026-11-02T06:00:00.000Z',
    }),
    updated_at: datetime().meta({
      description: 'Когда изменён.',
      example: '2026-12-01T11:12:00.000Z',
    }),
  })
  .meta({ id: 'Sku', description: 'Карточка справочника SKU.' });

export type Sku = z.infer<typeof SkuSchema>;

export const SkuPageSchema = paginatedResponseSchema(SkuSchema, 'SkuPage');

export const SKU_EXAMPLE: Sku = {
  id: SKU_ID_EXAMPLE,
  code: '101010102-00005',
  source: SkuSource.Xlsx,
  name: 'Молоко 2,5% 1 л',
  category: {
    id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a71',
    sap_code: '10101',
    name_ru: 'Молочное',
    product_group: ProductGroup.Fresh,
  },
  brand: 'Nestlé',
  pack_qty: 1,
  pack_unit: PackUnit.Liter,
  spec: null,
  ean: '4780012345011',
  km_number: 3,
  sets: [SkuSet.Kvi, SkuSet.FirstPrice],
  baskets_count: 2,
  archived_at: null,
  created_at: '2026-11-02T06:00:00.000Z',
  updated_at: '2026-12-01T11:12:00.000Z',
};

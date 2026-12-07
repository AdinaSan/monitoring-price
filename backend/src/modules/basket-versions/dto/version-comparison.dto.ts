import { z } from 'zod';
import { BasketVersionStatus } from '../../../common/enums';
import { commercialField } from '../../../common/security/commercial-fields';
import { VERSION_EXAMPLE } from './basket-versions.examples';

const isoDate = () => z.iso.date();

export const BasketVersionRefSchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id версии.', example: VERSION_EXAMPLE.id }),
    version: z
      .int()
      .positive()
      .meta({ description: 'Номер версии в корзине.', example: 2 }),
    status: z.enum(BasketVersionStatus).meta({
      description:
        '`active` — текущая, `superseded` — заменена, `draft` — черновик.',
      example: BasketVersionStatus.Active,
    }),
  })
  .meta({ id: 'BasketVersionRef', description: 'Версия корзины (кратко).' });

export const BasketItemSnapshotSchema = z
  .object({
    sku_id: z
      .uuid()
      .meta({ description: 'Id SKU.', example: VERSION_EXAMPLE.skuId }),
    sku_code: z
      .string()
      .meta({ description: 'Код SAP.', example: '101010102-00005' }),
    sku_name: z.string().meta({
      description: 'Наименование из справочника.',
      example: 'Hydrolife_Вода Eco без газа 1,5л',
    }),
    our_price: z.int().positive().nullable().meta({
      description: 'РЦ Korzinka (с нашей акцией, если идёт), сум.',
      example: 4790,
    }),
    our_regular_price: z.int().positive().nullable().meta({
      description: 'Цена без РМ (регулярная), сум; `null` — акции нет.',
      example: null,
    }),
    our_promo_until: isoDate().nullable().meta({
      description: 'Срок нашей акции (РМ), включительно; `null` — акции нет.',
      example: null,
    }),
    sales_volume: commercialField(
      z.number().nonnegative(),
      'Объём продаж за период, шт или кг — вес SKU в PI.',
      70452,
    ),
    purchase_price: commercialField(
      z.number().nonnegative().nullable(),
      'Закупочная цена за единицу, сум; `null` — SAP не отдал себестоимость (Q-35).',
      4172,
    ),
  })
  .meta({
    id: 'BasketItemSnapshot',
    description: 'SKU версии корзины с ценами и весом.',
  });

const NumberChangeSchema = z
  .object({
    before: z.number().nullable().meta({ description: 'Было.', example: 4790 }),
    after: z.number().nullable().meta({ description: 'Стало.', example: 4990 }),
    delta: z.number().nullable().meta({
      description: 'Стало − было; `null`, если одного значения нет.',
      example: 200,
    }),
    delta_percent: z.number().nullable().meta({
      description:
        'Изменение в % от «было», 1 знак; `null`, если «было» нет или 0.',
      example: 4.2,
    }),
  })
  .meta({ id: 'NumberChange', description: 'Изменение числа.' });

const NUMBER_CHANGE_EXAMPLE = {
  before: 70452,
  after: 68120,
  delta: -2332,
  delta_percent: -3.3,
};

export const ItemChangesSchema = z
  .object({
    our_price: NumberChangeSchema.optional(),
    our_regular_price: NumberChangeSchema.optional(),
    our_promo_until: z
      .object({
        before: isoDate()
          .nullable()
          .meta({ description: 'Было.', example: null }),
        after: isoDate()
          .nullable()
          .meta({ description: 'Стало.', example: '2026-11-20' }),
      })
      .optional()
      .meta({ description: 'Срок РМ.' }),
    sales_volume: commercialField(
      NumberChangeSchema,
      'Объём продаж.',
      NUMBER_CHANGE_EXAMPLE,
    ),
    purchase_price: commercialField(
      NumberChangeSchema,
      'Закупочная цена, сум.',
      {
        before: 4172,
        after: 4250,
        delta: 78,
        delta_percent: 1.9,
      },
    ),
  })
  .meta({
    id: 'BasketItemChanges',
    description:
      'Изменившиеся поля строки; неизменившихся полей в объекте нет.',
  });

const count = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

export const ComparisonSummarySchema = z
  .object({
    items_before: count('SKU в базовой версии.', 99),
    items_after: count('SKU в новой версии.', 101),
    added: count('Добавлено SKU.', 4),
    removed: count('Удалено SKU.', 2),
    changed: count('SKU с изменениями.', 7),
    unchanged: count('SKU без изменений.', 90),
    sales_volume_before: commercialField(
      z.number(),
      'Сумма объёма продаж в базовой версии.',
      4_412_000.5,
    ),
    sales_volume_after: commercialField(
      z.number(),
      'Сумма объёма продаж в новой версии.',
      4_520_310,
    ),
    sales_volume_delta: commercialField(
      z.number(),
      'Изменение суммы объёма продаж.',
      108_309.5,
    ),
    sales_volume_delta_percent: commercialField(
      z.number().nullable(),
      'Изменение суммы объёма продаж, %; `null` — в базовой версии 0.',
      2.5,
    ),
  })
  .meta({
    id: 'BasketComparisonSummary',
    description: 'Итоги сравнения составов.',
  });

export const VersionComparisonSchema = z.object({
  summary: ComparisonSummarySchema,
  added: z.array(BasketItemSnapshotSchema).meta({
    description: 'SKU, которых не было в базовой версии.',
  }),
  removed: z.array(BasketItemSnapshotSchema).meta({
    description:
      'SKU базовой версии, которых нет в новой (из волн пропадут со следующей волны).',
  }),
  changed: z
    .array(
      z.object({
        sku_id: z
          .uuid()
          .meta({ description: 'Id SKU.', example: VERSION_EXAMPLE.skuId }),
        sku_code: z
          .string()
          .meta({ description: 'Код SAP.', example: '101010102-00005' }),
        sku_name: z.string().meta({
          description: 'Наименование.',
          example: 'Hydrolife_Вода Eco без газа 1,5л',
        }),
        changes: ItemChangesSchema,
      }),
    )
    .meta({
      description: 'SKU, у которых изменились цены, срок РМ, объём или закуп.',
    }),
});

export const BasketVersionComparisonSchema = VersionComparisonSchema.extend({
  from_version: BasketVersionRefSchema,
  to_version: BasketVersionRefSchema,
}).meta({
  id: 'BasketVersionComparison',
  description:
    'Сравнение двух версий корзины: `from_version` — база, `to_version` — с чем сравниваем.',
});

export type BasketVersionComparison = z.infer<
  typeof BasketVersionComparisonSchema
>;
export type BasketVersionRef = z.infer<typeof BasketVersionRefSchema>;

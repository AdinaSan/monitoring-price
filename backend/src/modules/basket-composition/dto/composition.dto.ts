import { z } from 'zod';
import { BasketComposition, SkuSet } from '../../../common/enums';
import {
  COMPOSITION_LIST_MAX,
  CompositionFieldError,
} from '../composition.constants';

const SKU_ID_EXAMPLE = '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5d01';

export const BasketCompositionKindSchema = z.enum(BasketComposition).meta({
  id: 'BasketCompositionKind',
  description:
    'Откуда берётся состав корзины: `set` — все действующие SKU набора справочника (KVI, SKVI, TOP, First Price), состав обновляется сам; `list` — свой список SKU; `file` — файл корзины xlsx (`POST /admin/baskets/{id}/versions/import`).',
  example: BasketComposition.Set,
});

export const SkuSetSchema = z.enum(SkuSet).meta({
  id: 'SkuSet',
  description:
    'Набор SKU в справочнике: `kvi`, `skvi`, `top`, `first_price`. Один SKU может входить в несколько наборов.',
  example: SkuSet.Kvi,
});

const sourceFields = {
  composition: BasketCompositionKindSchema,
  set_code: SkuSetSchema.optional().meta({
    description:
      'Набор справочника. Обязателен для `set`, иначе не передаётся.',
    example: SkuSet.Kvi,
  }),
  sku_ids: z
    .array(z.uuid())
    .max(COMPOSITION_LIST_MAX)
    .transform((ids) => [...new Set(ids)])
    .optional()
    .meta({
      description: `Свой список SKU в порядке выбора (до ${COMPOSITION_LIST_MAX}, повторы отбрасываются). Обязателен для \`list\`, иначе не передаётся. Неизвестный или архивный id — 404 \`NOT_FOUND\` (\`details.field = sku_ids\`).`,
      example: [SKU_ID_EXAMPLE],
    }),
};

interface SourceFields {
  composition: BasketComposition;
  set_code?: SkuSet;
  sku_ids?: string[];
}

function checkSource(value: SourceFields, ctx: z.RefinementCtx): void {
  const fail = (path: string, message: CompositionFieldError): void => {
    ctx.addIssue({ code: 'custom', path: [path], message });
  };
  const isSet = value.composition === BasketComposition.Set;
  const isList = value.composition === BasketComposition.List;
  if (isSet && value.set_code === undefined) {
    fail('set_code', CompositionFieldError.SetRequired);
  }
  if (!isSet && value.set_code !== undefined) {
    fail('set_code', CompositionFieldError.NotApplicable);
  }
  if (isList && (value.sku_ids === undefined || value.sku_ids.length === 0)) {
    fail('sku_ids', CompositionFieldError.SkusRequired);
  }
  if (!isList && value.sku_ids !== undefined) {
    fail('sku_ids', CompositionFieldError.NotApplicable);
  }
}

export const BasketCompositionRequestSchema = z
  .object(sourceFields)
  .superRefine(checkSource)
  .meta({
    id: 'BasketCompositionRequest',
    description:
      'Откуда брать состав корзины. Ошибки полей: `set_required`, `skus_required`, `not_applicable`.',
  });

export type BasketCompositionRequest = z.infer<
  typeof BasketCompositionRequestSchema
>;

export const CompositionCountsSchema = z
  .object({
    skus: z.int().min(0).meta({
      description: 'SKU войдёт в корзину (архивные не считаются).',
      example: 248,
    }),
    without_price: z.int().min(0).meta({
      description:
        'Из них без цены Korzinka ни в одном нашем магазине (нет в файле «Цены и продажи»). Цену у конкурента соберут, но в индекс цен такой SKU не войдёт.',
      example: 3,
    }),
    without_sales: z.int().min(0).meta({
      description:
        'Из них без объёма продаж. Вес SKU в индексе — оборот, без продаж он нулевой.',
      example: 5,
    }),
  })
  .meta({
    id: 'CompositionCounts',
    description: 'Что получится, если собрать состав корзины сейчас.',
  });

export const BasketCompositionStateSchema = z
  .object({
    composition: BasketCompositionKindSchema,
    set_code: SkuSetSchema.nullable().meta({
      description: 'Набор справочника; `null`, если состав не по набору.',
      example: SkuSet.Kvi,
    }),
    counts: CompositionCountsSchema.nullable().meta({
      description: 'Состав на сейчас; `null` для состава из файла.',
    }),
    pending: z
      .object({
        added: z.int().min(0).meta({
          description: 'SKU добавится по сравнению с действующей версией.',
          example: 2,
        }),
        removed: z.int().min(0).meta({
          description: 'SKU уйдёт (сняли с набора, архив).',
          example: 1,
        }),
        values_changed: z.boolean().meta({
          description:
            '`true` — состав, цены Korzinka или продажи отличаются от действующей версии: перед следующим сбором соберётся новая версия. Собрать сразу — `POST …/composition/refresh`.',
          example: true,
        }),
      })
      .nullable()
      .meta({
        description:
          'Что изменится в следующем сборе; `null` для состава из файла.',
      }),
  })
  .meta({
    id: 'BasketCompositionState',
    description:
      'Источник состава корзины и его отличие от действующей версии.',
  });

export type BasketCompositionState = z.infer<
  typeof BasketCompositionStateSchema
>;

export const BasketChosenSkuListSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            id: z
              .uuid()
              .meta({ description: 'Id SKU.', example: SKU_ID_EXAMPLE }),
            code: z
              .string()
              .meta({ description: 'SAP-код.', example: '100234' }),
            name: z.string().meta({
              description: 'Название.',
              example: 'Молоко Nestle 3,2% 1 л',
            }),
            archived: z.boolean().meta({
              description:
                '`true` — SKU в архиве справочника: в сборы не попадает, пока не восстановлен.',
              example: false,
            }),
          })
          .meta({
            id: 'BasketChosenSku',
            description: 'SKU из своего списка корзины.',
          }),
      )
      .meta({ description: 'Выбранные SKU в порядке выбора.' }),
  })
  .meta({
    id: 'BasketChosenSkuList',
    description: `Свой список SKU корзины в порядке выбора (до ${COMPOSITION_LIST_MAX}); пустой, если состав не по списку.`,
  });

export type BasketChosenSkuList = z.infer<typeof BasketChosenSkuListSchema>;

export const COMPOSITION_STATE_EXAMPLE = {
  composition: BasketComposition.Set,
  set_code: SkuSet.Kvi,
  counts: { skus: 248, without_price: 3, without_sales: 5 },
  pending: { added: 2, removed: 1, values_changed: true },
} as const;

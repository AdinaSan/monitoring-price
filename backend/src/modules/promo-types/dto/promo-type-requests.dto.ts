import { z } from 'zod';
import { ArchiveFilterSchema } from '../../../common/dto/archive-filter.dto';
import {
  PROMO_CODE_PATTERN,
  PROMO_TYPE_LIMITS,
} from '../promo-types.constants';
import {
  PROMO_TYPE_ID_EXAMPLE,
  PromoIndexRuleSchema,
  PromoInputFieldSchema,
} from './promo-type.dto';

const name = () =>
  z.string().trim().min(1).max(PROMO_TYPE_LIMITS.NAME_MAX_LENGTH);
const bundleQty = () => z.int().min(1).max(PROMO_TYPE_LIMITS.BUNDLE_QTY_MAX);
const inputFields = () =>
  z.array(PromoInputFieldSchema).max(PROMO_TYPE_LIMITS.INPUT_FIELDS_MAX);

export const PromoTypeIdParamSchema = z.uuid().meta({
  description: 'Id типа промо.',
  example: PROMO_TYPE_ID_EXAMPLE,
});

export const ListPromoTypesQuerySchema = z.object({
  archive: ArchiveFilterSchema,
});

export type ListPromoTypesQuery = z.infer<typeof ListPromoTypesQuerySchema>;

export const CreatePromoTypeRequestSchema = z
  .object({
    code: z
      .string()
      .max(PROMO_TYPE_LIMITS.CODE_MAX_LENGTH)
      .regex(PROMO_CODE_PATTERN)
      .optional()
      .meta({
        description:
          'Стабильный код (латиница, цифры, `_`, начинается с буквы). Не передавайте — сервер присвоит `promo_xxxxxxxx`. Уникален: 409 `CATALOG_CODE_TAKEN`.',
        example: 'basket_discount',
      }),
    name_ru: name().meta({
      description: 'Название на русском.',
      example: 'Скидка по чеку',
    }),
    name_uz: name().meta({
      description: 'Название на узбекском.',
      example: 'Chek chegirmasi',
    }),
    name_en: name().meta({
      description: 'Название на английском.',
      example: 'Receipt discount',
    }),
    index_rule: PromoIndexRuleSchema,
    paid_qty: bundleQty().nullable().default(null).meta({
      description:
        'N механики N+M (1–99); `null` — не N+M. Только вместе с `free_qty`.',
      example: 2,
    }),
    free_qty: bundleQty().nullable().default(null).meta({
      description:
        'M механики N+M (1–99); `null` — не N+M. Только вместе с `paid_qty`.',
      example: 1,
    }),
    input_fields: inputFields().default([]).meta({
      description:
        'Поля ввода оператора без повторов; пусто — оператор выбирает только тип.',
    }),
    is_visible: z.boolean().default(true).meta({
      description: 'Показывать операторам в Mini App; по умолчанию `true`.',
      example: true,
    }),
  })
  .meta({
    id: 'CreatePromoTypeRequest',
    description:
      'Новый тип промо; ставится в конец списка (`sort_order` = максимум + 1).',
  });

export type CreatePromoTypeRequest = z.infer<
  typeof CreatePromoTypeRequestSchema
>;

export const UpdatePromoTypeRequestSchema = z
  .object({
    name_ru: name()
      .optional()
      .meta({ description: 'Название на русском.', example: '3+1' }),
    name_uz: name()
      .optional()
      .meta({ description: 'Название на узбекском.', example: '3+1' }),
    name_en: name()
      .optional()
      .meta({ description: 'Название на английском.', example: '3+1' }),
    index_rule: PromoIndexRuleSchema.optional(),
    paid_qty: bundleQty().nullable().optional().meta({
      description:
        'N механики N+M; `null` вместе с `free_qty: null` — убрать механику.',
      example: 3,
    }),
    free_qty: bundleQty().nullable().optional().meta({
      description:
        'M механики N+M; `null` вместе с `paid_qty: null` — убрать механику.',
      example: 1,
    }),
    input_fields: inputFields().optional().meta({
      description: 'Поля ввода оператора (весь список заменяется).',
    }),
    is_visible: z.boolean().optional().meta({
      description:
        'Показывать операторам; `false` скрывает тип, история промо остаётся.',
      example: true,
    }),
  })
  .meta({
    id: 'UpdatePromoTypeRequest',
    description:
      'Изменения типа промо: переданные поля заменяются. Код не меняется. Изменение действует со следующей волны.',
  });

export type UpdatePromoTypeRequest = z.infer<
  typeof UpdatePromoTypeRequestSchema
>;

export const ReorderPromoTypesRequestSchema = z
  .object({
    ids: z
      .array(z.uuid())
      .min(1)
      .meta({
        description:
          'Id всех действующих (не архивных) типов в новом порядке: первый получает `sort_order` 0. Состав должен совпадать с действующими типами.',
        example: [PROMO_TYPE_ID_EXAMPLE],
      }),
  })
  .meta({
    id: 'ReorderPromoTypesRequest',
    description: 'Новый порядок типов промо.',
  });

export type ReorderPromoTypesRequest = z.infer<
  typeof ReorderPromoTypesRequestSchema
>;

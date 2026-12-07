import { z } from 'zod';
import { PromoIndexRule, PromoInputField } from '../../../common/enums';

const datetime = () => z.iso.datetime({ offset: true });

export const PROMO_TYPE_ID_EXAMPLE = '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a91';

export const PromoIndexRuleSchema = z.enum(PromoIndexRule).meta({
  id: 'PromoIndexRule',
  description:
    'Как тип учитывается в PI: `count` — входит в фактический PI (для N+M по цене за 1 шт), `separate` — не входит в основной PI, считается отдельным индексом («PI по карте»), `exclude` — не учитывается.',
  example: PromoIndexRule.Count,
});

export const PromoInputFieldSchema = z.enum(PromoInputField).meta({
  id: 'PromoInputField',
  description:
    'Что вводит оператор: `regular_price` — регулярная цена, `promo_until` — дата «Акция до», `discount_percent` — скидка %, `mechanic_note` — описание механики (комментарий обязателен).',
  example: PromoInputField.PromoUntil,
});

export const PromoTypeSchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id типа промо.', example: PROMO_TYPE_ID_EXAMPLE }),
    code: z.string().meta({
      description:
        'Стабильный код: на него ссылаются расчёт PI и экспорт. Не меняется. У встроенных типов: `one_plus_one`, `two_plus_one`, `card_price`, `discount_percent`, `other`.',
      example: 'one_plus_one',
    }),
    name_ru: z
      .string()
      .meta({ description: 'Название на русском.', example: '1+1' }),
    name_uz: z
      .string()
      .meta({ description: 'Название на узбекском.', example: '1+1' }),
    name_en: z
      .string()
      .meta({ description: 'Название на английском.', example: '1+1' }),
    index_rule: PromoIndexRuleSchema,
    paid_qty: z.int().nullable().meta({
      description:
        'N механики N+M — сколько единиц оплачивается; `null` — не N+M.',
      example: 1,
    }),
    free_qty: z.int().nullable().meta({
      description:
        'M механики N+M — сколько единиц в подарок; `null` — не N+M.',
      example: 1,
    }),
    input_fields: z.array(PromoInputFieldSchema).meta({
      description: 'Поля, которые оператор заполняет для этого типа.',
    }),
    is_visible: z.boolean().meta({
      description:
        '`true` — тип виден операторам в Mini App; `false` — скрыт у операторов, но остаётся в истории промо.',
      example: true,
    }),
    sort_order: z.int().meta({
      description: 'Порядок в таблице и в Mini App (по возрастанию).',
      example: 0,
    }),
    is_system: z.boolean().meta({
      description:
        '`true` — встроенный тип, на который опирается расчёт PI: его нельзя удалить или архивировать, только скрыть.',
      example: true,
    }),
    archived_at: datetime().nullable().meta({
      description: 'Когда архивирован; `null` — действует.',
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
  .meta({ id: 'PromoType', description: 'Тип промо.' });

export type PromoType = z.infer<typeof PromoTypeSchema>;

export const PromoTypeListSchema = z
  .object({
    items: z.array(PromoTypeSchema).meta({
      description:
        'Типы промо по порядку показа (`sort_order`). Пагинации нет: типов единицы.',
    }),
  })
  .meta({ id: 'PromoTypeList', description: 'Типы промо.' });

export const PromoDeleteResultSchema = z
  .object({
    outcome: z.enum(['deleted', 'archived']).meta({
      description:
        '`deleted` — тип нигде не использовался и удалён; `archived` — тип есть в истории строк и отправлен в архив.',
      example: 'archived',
    }),
  })
  .meta({
    id: 'PromoTypeDeleteResult',
    description: 'Итог удаления типа промо.',
  });

export const PROMO_TYPE_EXAMPLE: PromoType = {
  id: PROMO_TYPE_ID_EXAMPLE,
  code: 'one_plus_one',
  name_ru: '1+1',
  name_uz: '1+1',
  name_en: '1+1',
  index_rule: PromoIndexRule.Count,
  paid_qty: 1,
  free_qty: 1,
  input_fields: [PromoInputField.PromoUntil],
  is_visible: true,
  sort_order: 0,
  is_system: true,
  archived_at: null,
  created_at: '2026-11-02T06:00:00.000Z',
  updated_at: '2026-12-01T11:12:00.000Z',
};

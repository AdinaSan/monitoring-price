import { z } from 'zod';
import { PaginationQuerySchema } from '../../../common/dto/pagination.dto';
import { BASKET_LIMITS, BasketArchiveFilter } from '../baskets.constants';
import { PutBasketScheduleRequestSchema } from './basket-schedule-request.dto';
import { BasketKindSchema } from './basket.dto';
import { BASKET_EXAMPLE, BASKET_OPERATOR_EXAMPLE } from './baskets.examples';

export const BasketIdParamSchema = z.uuid().meta({
  description: 'Id корзины.',
  example: BASKET_EXAMPLE.id,
});

/** Операторы корзины: состав целиком, без повторов. */
export const BasketOperatorIdsSchema = z
  .array(z.uuid())
  .max(BASKET_LIMITS.OPERATOR_IDS_MAX)
  .transform((ids) => [...new Set(ids)]);

const NameSchema = z.string().trim().min(1).max(BASKET_LIMITS.NAME_MAX_LENGTH);
const DescriptionSchema = z
  .string()
  .trim()
  .max(BASKET_LIMITS.DESCRIPTION_MAX_LENGTH);

export const CreateBasketRequestSchema = z
  .object({
    code: z
      .string()
      .trim()
      .regex(BASKET_LIMITS.CODE_PATTERN)
      .max(BASKET_LIMITS.CODE_MAX_LENGTH)
      .meta({
        description: `Стабильный код: латиница в верхнем регистре, цифры и \`_\`, до ${BASKET_LIMITS.CODE_MAX_LENGTH} символов. Уникален (409 \`BASKET_CODE_TAKEN\`), после создания не меняется.`,
        example: 'SKVI',
      }),
    name: NameSchema.meta({
      description: `Название, до ${BASKET_LIMITS.NAME_MAX_LENGTH} символов.`,
      example: 'SKVI',
    }),
    description: DescriptionSchema.optional().meta({
      description: `Описание, до ${BASKET_LIMITS.DESCRIPTION_MAX_LENGTH} символов.`,
      example: 'Вторая линия ключевых товаров',
    }),
    owner_id: z.uuid().optional().meta({
      description:
        'Ответственный — действующий сотрудник офиса (менеджер, утверждающий, суперадмин); иначе 404 `NOT_FOUND` с `details.field = owner_id`.',
      example: BASKET_EXAMPLE.owner.id,
    }),
    operator_ids: BasketOperatorIdsSchema.default([]).meta({
      description: `Операторы, которые собирают корзину (до ${BASKET_LIMITS.OPERATOR_IDS_MAX}). Маркеты без закреплённого оператора делятся между ними поровну внутри их регионов. Не действующий оператор — 404 \`NOT_FOUND\` (\`details.field = operator_ids\`).`,
      example: [BASKET_OPERATOR_EXAMPLE.id],
    }),
    schedule: PutBasketScheduleRequestSchema.optional().meta({
      description:
        'Сроки волн: даты первой волны и повтор. Не переданы — задаются позже (`PUT /admin/baskets/{id}/schedule`), до этого волны не создаются.',
    }),
  })
  .meta({
    id: 'CreateBasketRequest',
    description:
      'Новая корзина. Операторов и сроки можно задать сразу — всё сохраняется вместе.',
  });

export type CreateBasketRequest = z.infer<typeof CreateBasketRequestSchema>;

export const UpdateBasketRequestSchema = z
  .object({
    name: NameSchema.optional().meta({
      description: 'Новое название.',
      example: 'KVI',
    }),
    description: DescriptionSchema.nullable().optional().meta({
      description: 'Новое описание; `null` — очистить.',
      example: null,
    }),
    kind: BasketKindSchema.optional().meta({
      description:
        'Постоянная или разовая. Действует на следующие сборы; расписание не меняет.',
    }),
    owner_id: z.uuid().nullable().optional().meta({
      description: 'Новый ответственный; `null` — снять.',
      example: BASKET_EXAMPLE.owner.id,
    }),
  })
  .meta({
    id: 'UpdateBasketRequest',
    description: 'Изменение корзины: передаются только меняющиеся поля.',
  });

export type UpdateBasketRequest = z.infer<typeof UpdateBasketRequestSchema>;

export const ListBasketsQuerySchema = PaginationQuerySchema.extend({
  archive: z
    .enum(BasketArchiveFilter)
    .default(BasketArchiveFilter.Active)
    .meta({
      description:
        '`active` — действующие (по умолчанию), `archived` — в архиве, `all` — все.',
      example: BasketArchiveFilter.Active,
    }),
  q: z
    .string()
    .trim()
    .min(1)
    .max(BASKET_LIMITS.NAME_MAX_LENGTH)
    .optional()
    .meta({
      description: 'Поиск по коду и названию (подстрока, без учёта регистра).',
      example: 'kvi',
    }),
});

export type ListBasketsQuery = z.infer<typeof ListBasketsQuerySchema>;

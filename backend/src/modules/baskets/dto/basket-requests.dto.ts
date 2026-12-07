import { z } from 'zod';
import { PaginationQuerySchema } from '../../../common/dto/pagination.dto';
import { BASKET_LIMITS, BasketArchiveFilter } from '../baskets.constants';
import { BasketFrequencySchema } from './basket.dto';
import { BASKET_EXAMPLE } from './baskets.examples';

export const BasketIdParamSchema = z.uuid().meta({
  description: 'Id корзины.',
  example: BASKET_EXAMPLE.id,
});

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
  })
  .meta({ id: 'CreateBasketRequest', description: 'Новая корзина.' });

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

export const PutBasketScheduleRequestSchema = z
  .object({
    frequency: BasketFrequencySchema,
    start_weekday: z.int().min(1).max(7).meta({
      description: 'День старта, ISO: 1 — понедельник … 7 — воскресенье.',
      example: 1,
    }),
    collection_days: z
      .int()
      .positive()
      .max(BASKET_LIMITS.COLLECTION_DAYS_MAX)
      .optional()
      .meta({
        description: `Срок сбора, суток (1–${BASKET_LIMITS.COLLECTION_DAYS_MAX}). Не передан — значение по умолчанию для частоты из параметров системы (3/5/7, Q-08) на момент сохранения.`,
        example: 3,
      }),
    is_active: z.boolean().default(true).meta({
      description: 'Включено ли расписание (по умолчанию `true`).',
      example: true,
    }),
  })
  .meta({
    id: 'PutBasketScheduleRequest',
    description:
      'Расписание волн корзины целиком (создаёт или заменяет). Действует со следующей волны.',
  });

export type PutBasketScheduleRequest = z.infer<
  typeof PutBasketScheduleRequestSchema
>;

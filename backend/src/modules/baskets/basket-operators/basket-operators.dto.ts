import { z } from 'zod';
import { UserStatus } from '../../../common/enums';
import { RegionSchema } from '../../regions/dto/region.dto';
import { BASKET_LIMITS } from '../baskets.constants';
import { BasketOperatorIdsSchema } from '../dto/basket-requests.dto';
import {
  BASKET_OPERATOR_EXAMPLE,
  BASKET_STORE_EXAMPLE,
} from '../dto/baskets.examples';

export const BASKET_OPERATOR_ROW_EXAMPLE = {
  ...BASKET_OPERATOR_EXAMPLE,
  status: UserStatus.Active,
  regions: [BASKET_STORE_EXAMPLE.region],
  stores_in_regions: 5,
} as const;

export const BasketOperatorSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id оператора.',
      example: BASKET_OPERATOR_EXAMPLE.id,
    }),
    full_name: z.string().meta({
      description: 'ФИО.',
      example: BASKET_OPERATOR_EXAMPLE.full_name,
    }),
    status: z.enum(UserStatus).meta({
      description:
        'Статус: `active`, `invited` (назначать можно заранее), `disabled` — отключён, маркеты не получает.',
      example: UserStatus.Active,
    }),
    regions: z.array(RegionSchema).meta({
      description:
        'Регионы оператора: он получает маркеты корзины только из них.',
    }),
    stores_in_regions: z.int().min(0).meta({
      description:
        'Сколько маркетов корзины (не в архиве) в его регионах. 0 — при раздаче ему ничего не достанется.',
      example: 5,
    }),
  })
  .meta({ id: 'BasketOperator', description: 'Оператор корзины.' });

export type BasketOperator = z.infer<typeof BasketOperatorSchema>;

export const BasketOperatorListSchema = z
  .object({
    items: z.array(BasketOperatorSchema).meta({
      description: 'Операторы корзины по алфавиту; архивные не показываются.',
    }),
  })
  .meta({ id: 'BasketOperatorList', description: 'Операторы корзины.' });

export type BasketOperatorList = z.infer<typeof BasketOperatorListSchema>;

export const PutBasketOperatorsRequestSchema = z
  .object({
    operator_ids: BasketOperatorIdsSchema.meta({
      description: `Состав операторов целиком (до ${BASKET_LIMITS.OPERATOR_IDS_MAX}); пустой список — снять всех. Не найден, отключён или в архиве — 404 \`NOT_FOUND\` (\`details.operator_ids\`), ничего не меняется.`,
      example: [BASKET_OPERATOR_EXAMPLE.id],
    }),
    apply_to_active_waves: z.boolean().default(false).meta({
      description:
        '`true` — заново раздать маркеты идущих волн корзины: свободные и «Не начатые», полученные от корзины. Закреплённые за маркетом, назначенные разово и взятые в работу не трогаются. По умолчанию — только со следующей волны.',
      example: false,
    }),
  })
  .meta({
    id: 'PutBasketOperatorsRequest',
    description: 'Операторы корзины — заменяет весь список.',
  });

export type PutBasketOperatorsRequest = z.infer<
  typeof PutBasketOperatorsRequestSchema
>;

export const BasketOperatorsChangeSchema = z
  .object({
    items: z.array(BasketOperatorSchema).meta({
      description: 'Операторы корзины после изменения.',
    }),
    applied_to_tasks: z.int().min(0).meta({
      description:
        'Сколько заданий идущих волн сменили оператора (0, если `apply_to_active_waves = false`).',
      example: 4,
    }),
  })
  .meta({
    id: 'BasketOperatorsChange',
    description: 'Итог изменения операторов корзины.',
  });

export type BasketOperatorsChange = z.infer<typeof BasketOperatorsChangeSchema>;

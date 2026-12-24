import { z } from 'zod';
import {
  PaginationQuerySchema,
  paginatedResponseSchema,
} from '../../../common/dto/pagination.dto';
import { ChainKind } from '../../../common/enums';
import { RegionSchema } from '../../regions/dto/region.dto';
import { BASKET_LIMITS, BasketStoreOperatorSource } from '../baskets.constants';
import { UserRefSchema } from './basket.dto';
import {
  BASKET_COMPETITOR_EXAMPLE,
  BASKET_EXAMPLE,
  BASKET_STORE_EXAMPLE,
} from './baskets.examples';

const datetime = () => z.iso.datetime({ offset: true });

const ChainKindSchema = z.enum(ChainKind).meta({
  description: '`chain` — сеть магазинов, `bazaar` — базар.',
  example: ChainKind.Chain,
});

export const BasketCompetitorSchema = z
  .object({
    chain_id: z.uuid().meta({
      description: 'Id сети.',
      example: BASKET_COMPETITOR_EXAMPLE.chain_id,
    }),
    name: z.string().meta({ description: 'Название сети.', example: 'Makro' }),
    kind: ChainKindSchema,
    archived: z.boolean().meta({
      description:
        'Сеть в архиве: в новые волны не попадает (ТЗ §7, правило 6), история и PI сохраняются.',
      example: false,
    }),
    stores_bound: z.int().min(0).meta({
      description: 'Сколько маркетов этой сети привязано к корзине.',
      example: 1,
    }),
    added_at: datetime().meta({
      description: 'Когда добавлена в корзину.',
      example: BASKET_COMPETITOR_EXAMPLE.added_at,
    }),
  })
  .meta({ id: 'BasketCompetitor', description: 'Конкурент (сеть) корзины.' });

export type BasketCompetitor = z.infer<typeof BasketCompetitorSchema>;

export const BasketCompetitorListSchema = z
  .object({
    items: z.array(BasketCompetitorSchema).meta({
      description: 'Конкуренты по названию.',
    }),
  })
  .meta({ id: 'BasketCompetitorList', description: 'Конкуренты корзины.' });

export const AddBasketCompetitorRequestSchema = z
  .object({
    chain_id: z.uuid().meta({
      description:
        'Сеть или базар (неархивные). Нет такой — 404 `NOT_FOUND` (`details.field = chain_id`). Повтор не ошибка.',
      example: BASKET_EXAMPLE.chainId,
    }),
  })
  .meta({
    id: 'AddBasketCompetitorRequest',
    description: 'Добавить конкурента.',
  });

export type AddBasketCompetitorRequest = z.infer<
  typeof AddBasketCompetitorRequestSchema
>;

export const ChainIdParamSchema = z.uuid().meta({
  description: 'Id сети.',
  example: BASKET_EXAMPLE.chainId,
});

export const BasketStoreSchema = z
  .object({
    store_id: z.uuid().meta({
      description: 'Id маркета.',
      example: BASKET_STORE_EXAMPLE.store_id,
    }),
    name: z
      .string()
      .meta({ description: 'Название маркета.', example: 'Makro — Ташкент' }),
    address: z
      .string()
      .nullable()
      .meta({ description: 'Адрес; `null` — не указан.', example: null }),
    city_name: z.string().meta({ description: 'Город.', example: 'Ташкент' }),
    chain: z
      .object({
        id: z
          .uuid()
          .meta({ description: 'Id сети.', example: BASKET_EXAMPLE.chainId }),
        name: z.string().meta({ description: 'Сеть.', example: 'Makro' }),
        kind: ChainKindSchema,
        is_competitor: z.boolean().meta({
          description:
            'Сеть есть среди конкурентов корзины. Если нет — по маркету заданий не будет, пока сеть не добавят.',
          example: true,
        }),
      })
      .meta({ description: 'Сеть маркета.' }),
    region: RegionSchema.meta({ description: 'Регион маркета (через город).' }),
    archived: z.boolean().meta({
      description: 'Маркет в архиве — в новые волны не попадает.',
      example: false,
    }),
    operators: z.array(UserRefSchema).meta({
      description:
        'Кто может собирать маркет в новой волне: закреплённый за ним оператор либо операторы корзины его региона (достанется одному). Пусто — задание будет свободным.',
    }),
    operator_source: z.enum(BasketStoreOperatorSource).nullable().meta({
      description:
        'Откуда операторы: `store` — закреплён за маркетом (действует во всех корзинах), `basket` — операторы корзины; `null` — никого.',
      example: BasketStoreOperatorSource.Basket,
    }),
    bound_at: datetime().meta({
      description: 'Когда привязан к корзине.',
      example: BASKET_STORE_EXAMPLE.bound_at,
    }),
  })
  .meta({ id: 'BasketStore', description: 'Маркет, привязанный к корзине.' });

export type BasketStore = z.infer<typeof BasketStoreSchema>;

export const BasketStorePageSchema = paginatedResponseSchema(
  BasketStoreSchema,
  'BasketStorePage',
);

export const ListBasketStoresQuerySchema = PaginationQuerySchema.extend({
  region_id: z.uuid().optional().meta({
    description: 'Только маркеты региона.',
    example: BASKET_STORE_EXAMPLE.region.id,
  }),
  chain_id: z.uuid().optional().meta({
    description: 'Только маркеты сети.',
    example: BASKET_EXAMPLE.chainId,
  }),
});

export type ListBasketStoresQuery = z.infer<typeof ListBasketStoresQuerySchema>;

export const BasketStoreSelectionSchema = z
  .object({
    store_ids: z
      .array(z.uuid())
      .min(1)
      .max(BASKET_LIMITS.STORE_IDS_MAX)
      .optional()
      .meta({
        description: `Конкретные маркеты (до ${BASKET_LIMITS.STORE_IDS_MAX}). Неизвестный или архивный id — 404 \`NOT_FOUND\` (\`details.store_ids\`), ничего не меняется.`,
        example: [BASKET_EXAMPLE.storeId],
      }),
    chain_id: z.uuid().optional().meta({
      description:
        'Все неархивные маркеты сети (вместе с `region_id` — сети в регионе).',
      example: BASKET_EXAMPLE.chainId,
    }),
    region_id: z.uuid().optional().meta({
      description:
        'Все неархивные маркеты региона (вместе с `chain_id` — сети в регионе).',
      example: BASKET_STORE_EXAMPLE.region.id,
    }),
  })
  .refine(
    (value) =>
      value.store_ids !== undefined ||
      value.chain_id !== undefined ||
      value.region_id !== undefined,
    { error: 'Expected store_ids, chain_id or region_id' },
  )
  .meta({
    id: 'BasketStoreSelection',
    description:
      'Какие маркеты привязать или отвязать: список id **или** фильтр по сети и/или региону (хотя бы одно поле). Если заданы и id, и фильтр — берутся id, удовлетворяющие фильтру.',
  });

export type BasketStoreSelection = z.infer<typeof BasketStoreSelectionSchema>;

export const BasketStoresChangeSchema = z
  .object({
    affected: z.int().min(0).meta({
      description:
        'Сколько привязок добавлено или снято (уже привязанные не считаются).',
      example: 3,
    }),
    stores_count: z.int().min(0).meta({
      description: 'Всего маркетов у корзины после изменения.',
      example: 10,
    }),
  })
  .meta({
    id: 'BasketStoresChange',
    description: 'Итог привязки или отвязки маркетов.',
  });

export type BasketStoresChange = z.infer<typeof BasketStoresChangeSchema>;

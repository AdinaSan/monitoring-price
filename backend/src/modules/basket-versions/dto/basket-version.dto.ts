import { z } from 'zod';
import {
  PaginationMetaSchema,
  PaginationQuerySchema,
  paginatedResponseSchema,
} from '../../../common/dto/pagination.dto';
import { BasketVersionStatus } from '../../../common/enums';
import { commercialField } from '../../../common/security/commercial-fields';
import { UserRefSchema } from '../../baskets/dto/basket.dto';
import { VERSION_ITEMS_SEARCH_MAX_LENGTH } from '../basket-versions.constants';
import { VERSION_EXAMPLE } from './basket-versions.examples';

const datetime = () => z.iso.datetime({ offset: true });
const isoDate = () => z.iso.date();

export const BasketVersionIdParamSchema = z.uuid().meta({
  description: 'Id версии корзины.',
  example: VERSION_EXAMPLE.id,
});

export const BasketVersionSchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id версии.', example: VERSION_EXAMPLE.id }),
    basket_id: z
      .uuid()
      .meta({ description: 'Id корзины.', example: VERSION_EXAMPLE.basketId }),
    version: z
      .int()
      .positive()
      .meta({ description: 'Номер версии в корзине: 1, 2, 3…', example: 3 }),
    status: z.enum(BasketVersionStatus).meta({
      description:
        '`active` — текущая: из неё следующая волна возьмёт состав и веса; `superseded` — заменена (волны, созданные из неё, ссылаются на неё навсегда); `draft` — черновик (загрузкой не создаётся).',
      example: BasketVersionStatus.Active,
    }),
    valid_from: isoDate().nullable().meta({
      description:
        'С какой даты действует (из формы загрузки); `null` — не указано.',
      example: '2026-12-07',
    }),
    sales_period_from: isoDate().nullable().meta({
      description:
        'Начало периода объёма продаж (Q-26: как в файле или форме, может быть устаревшим).',
      example: '2026-09-12',
    }),
    sales_period_to: isoDate().nullable().meta({
      description: 'Конец периода объёма продаж.',
      example: '2026-09-22',
    }),
    items_count: z
      .int()
      .min(0)
      .meta({ description: 'SKU в версии.', example: 99 }),
    sales_volume_total: commercialField(
      z.number().nonnegative(),
      'Сумма объёма продаж версии (знаменатель весов PI), шт/кг.',
      4_412_000.5,
    ),
    source_file_name: z.string().nullable().meta({
      description:
        'Имя загруженного xlsx; `null` — версия создана не загрузкой (сид, миграция).',
      example: 'KVI 04.11.2026.xlsx',
    }),
    import_id: z.uuid().nullable().meta({
      description:
        'Загрузка, которая создала версию (`GET …/versions/imports/{importId}`).',
      example: null,
    }),
    created_at: datetime().meta({
      description: 'Когда создана.',
      example: VERSION_EXAMPLE.createdAt,
    }),
    created_by: UserRefSchema.nullable().meta({
      description: 'Кто загрузил; `null` — система.',
    }),
    activated_at: datetime().nullable().meta({
      description: 'Когда стала активной.',
      example: VERSION_EXAMPLE.createdAt,
    }),
    activated_by: UserRefSchema.nullable().meta({
      description: 'Кто применил.',
    }),
  })
  .meta({
    id: 'BasketVersion',
    description: 'Версия корзины: состав, цены Korzinka и веса SKU.',
  });

export type BasketVersion = z.infer<typeof BasketVersionSchema>;

export const BasketVersionPageSchema = paginatedResponseSchema(
  BasketVersionSchema,
  'BasketVersionPage',
);

export const BasketVersionItemSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id строки версии (basket_item).',
      example: VERSION_EXAMPLE.itemId,
    }),
    sku: z
      .object({
        id: z
          .uuid()
          .meta({ description: 'Id SKU.', example: VERSION_EXAMPLE.skuId }),
        code: z
          .string()
          .meta({ description: 'Код SAP.', example: '101010102-00005' }),
        name: z.string().meta({
          description: 'Наименование.',
          example: 'Hydrolife_Вода Eco без газа 1,5л',
        }),
        archived: z
          .boolean()
          .meta({ description: 'SKU в архиве справочника.', example: false }),
      })
      .meta({ description: 'SKU.' }),
    our_price: z
      .int()
      .positive()
      .nullable()
      .meta({ description: 'РЦ Korzinka, сум.', example: 4790 }),
    our_regular_price: z.int().positive().nullable().meta({
      description: 'Цена без РМ, сум; `null` — акции нет.',
      example: null,
    }),
    our_promo_until: isoDate()
      .nullable()
      .meta({ description: 'Срок РМ; `null` — акции нет.', example: null }),
    sort_order: z
      .int()
      .min(0)
      .meta({ description: 'Порядок как в файле.', example: 0 }),
    sales_volume: commercialField(
      z.number().nonnegative(),
      'Объём продаж, шт/кг — вес в PI.',
      70452,
    ),
    purchase_price: commercialField(
      z.number().nonnegative().nullable(),
      'Закупочная цена за единицу, сум; `null` — нет данных (Q-35).',
      4172,
    ),
  })
  .meta({ id: 'BasketVersionItem', description: 'Строка версии корзины.' });

export type BasketVersionItem = z.infer<typeof BasketVersionItemSchema>;

export const BasketVersionDetailSchema = z
  .object({
    version: BasketVersionSchema,
    items: z
      .array(BasketVersionItemSchema)
      .meta({ description: 'Строки текущей страницы (порядок файла).' }),
    meta: PaginationMetaSchema,
  })
  .meta({
    id: 'BasketVersionDetail',
    description: 'Версия корзины и страница её состава.',
  });

export type BasketVersionDetail = z.infer<typeof BasketVersionDetailSchema>;

export const ListVersionsQuerySchema = PaginationQuerySchema;
export type ListVersionsQuery = z.infer<typeof ListVersionsQuerySchema>;

export const ListVersionItemsQuerySchema = PaginationQuerySchema.extend({
  q: z
    .string()
    .trim()
    .min(1)
    .max(VERSION_ITEMS_SEARCH_MAX_LENGTH)
    .optional()
    .meta({
      description:
        'Поиск по коду SAP и наименованию: подстрока без учёта регистра.',
      example: 'вода',
    }),
});

export type ListVersionItemsQuery = z.infer<typeof ListVersionItemsQuerySchema>;

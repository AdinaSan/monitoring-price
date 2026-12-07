import { z } from 'zod';
import { PAGINATION } from '../constants/pagination.constants';

/**
 * Query-параметры пагинации. Расширяйте фильтрами эндпоинта:
 * `PaginationQuerySchema.extend({ status: z.enum(RowStatus).optional() })`.
 * Не задавайте `.meta({ id })` у query-схем: тогда Swagger покажет каждый параметр отдельно.
 */
export const PaginationQuerySchema = z.object({
  page: z.coerce
    .number()
    .int()
    .min(PAGINATION.FIRST_PAGE)
    .default(PAGINATION.FIRST_PAGE)
    .meta({
      description: `Номер страницы, начиная с ${PAGINATION.FIRST_PAGE}.`,
      example: PAGINATION.FIRST_PAGE,
    }),
  page_size: z.coerce
    .number()
    .int()
    .min(1)
    .max(PAGINATION.MAX_PAGE_SIZE)
    .default(PAGINATION.DEFAULT_PAGE_SIZE)
    .meta({
      description: `Размер страницы: от 1 до ${PAGINATION.MAX_PAGE_SIZE}, по умолчанию ${PAGINATION.DEFAULT_PAGE_SIZE}.`,
      example: PAGINATION.DEFAULT_PAGE_SIZE,
    }),
});

export const PaginationMetaSchema = z
  .object({
    page: z.int().min(PAGINATION.FIRST_PAGE).meta({
      description: 'Текущая страница.',
      example: 1,
    }),
    page_size: z.int().min(1).meta({
      description: 'Размер страницы, применённый сервером.',
      example: PAGINATION.DEFAULT_PAGE_SIZE,
    }),
    total: z.int().min(0).meta({
      description: 'Общее количество элементов с учётом фильтров.',
      example: 137,
    }),
    total_pages: z.int().min(0).meta({
      description: 'Количество страниц; 0, если элементов нет.',
      example: 7,
    }),
  })
  .meta({ id: 'PaginationMeta', description: 'Сведения о странице списка.' });

export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;
export type PaginationMeta = z.infer<typeof PaginationMetaSchema>;

export interface Paginated<TItem> {
  items: TItem[];
  meta: PaginationMeta;
}

/**
 * Схема постраничного ответа `{ items, meta }`.
 * @param id имя компонента в OpenAPI, например `OperatorPage`.
 */
export function paginatedResponseSchema<TItem extends z.ZodType>(
  item: TItem,
  id: string,
) {
  return z
    .object({
      items: z.array(item).meta({ description: 'Элементы текущей страницы.' }),
      meta: PaginationMetaSchema,
    })
    .meta({ id, description: 'Постраничный список.' });
}

/** Считает meta для ответа по запросу и общему количеству. */
export function toPaginationMeta(
  query: PaginationQuery,
  total: number,
): PaginationMeta {
  return {
    page: query.page,
    page_size: query.page_size,
    total,
    total_pages: Math.ceil(total / query.page_size),
  };
}

/** Смещение для SQL `OFFSET`. */
export function toPaginationOffset(query: PaginationQuery): number {
  return (query.page - PAGINATION.FIRST_PAGE) * query.page_size;
}

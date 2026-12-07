import { type z } from 'zod';

/**
 * Коммерческая тайна Korzinka (ТЗ §2, §12; BE-1.07): закупочная цена, оборот и объём продаж.
 * Поле ответа считается коммерческим, если его имя равно префиксу или начинается с `<префикс>_`:
 * `purchase_price`, `purchase_price_avg`, `turnover`, `turnover_sum`, `sales_volume`, `sales_volume_kg`.
 *
 * Правила для модулей:
 * 1. Схемы ответов Mini App (`/app`) таких полей не объявляют вообще — проверяет тест
 *    `findCommercialFieldsInAppResponses` по OpenAPI-документу.
 * 2. В схемах админки поле объявляется через `commercialField(...)`: необязательное и с пометкой о праве.
 * 3. Глобальный CommercialFieldsInterceptor вырезает такие поля из любого ответа, кроме админки
 *    с правом `purchase_price.view` — даже если сервис по ошибке их вернул.
 */
export const COMMERCIAL_FIELD_PREFIXES = [
  'purchase_price',
  'turnover',
  'sales_volume',
] as const;

const FIELD_SUFFIX_SEPARATOR = '_';

export function isCommercialField(name: string): boolean {
  return COMMERCIAL_FIELD_PREFIXES.some(
    (prefix) =>
      name === prefix || name.startsWith(`${prefix}${FIELD_SUFFIX_SEPARATOR}`),
  );
}

/** Только простые объекты (литералы, JSON): Date, Buffer, потоки и классы не трогаем. */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** Копия значения без коммерческих полей на любом уровне вложенности. */
export function stripCommercialFields(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripCommercialFields);
  }
  if (!isPlainObject(value)) {
    return value;
  }
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !isCommercialField(key))
      .map(([key, nested]) => [key, stripCommercialFields(nested)]),
  );
}

const COMMERCIAL_FIELD_NOTE =
  'Только для админки с правом `purchase_price.view`; без права поле отсутствует в ответе. В Mini App не передаётся никогда.';

/**
 * Коммерческое поле в схеме ответа админки: необязательное, с пометкой о праве.
 * @example purchase_price: commercialField(z.number().nonnegative(), 'Закупочная цена за единицу, сум.', 11666.6256)
 */
export function commercialField<TSchema extends z.ZodType>(
  schema: TSchema,
  description: string,
  example: z.output<TSchema>,
) {
  return schema
    .optional()
    .meta({ description: `${description} ${COMMERCIAL_FIELD_NOTE}`, example });
}

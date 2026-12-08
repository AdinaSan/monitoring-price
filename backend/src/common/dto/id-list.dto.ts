import { z } from 'zod';

/** Максимум id в одном списочном параметре запроса (`ids`, `basket_ids`). */
export const IDS_QUERY_MAX = 100;
const IDS_SEPARATOR = ',';
const IDS_EXAMPLE =
  '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01,0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a02';

/**
 * Необязательный параметр запроса «список id»: uuid через запятую (`?ids=<uuid>,<uuid>`),
 * до 100 штук, повторы схлопываются; пустое значение или неверный uuid — 422 `VALIDATION_FAILED`.
 */
export const idListQuery = (description: string) =>
  z
    .string()
    .transform((value) => [
      ...new Set(
        value
          .split(IDS_SEPARATOR)
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    ])
    .pipe(z.array(z.uuid()).min(1).max(IDS_QUERY_MAX))
    .optional()
    .meta({
      description: `${description} Формат: uuid через запятую, до ${String(IDS_QUERY_MAX)}.`,
      example: IDS_EXAMPLE,
    });

/** Параметр `ids` списков справочников: получить записи по известным id одним запросом. */
export const IdsQuerySchema = idListQuery(
  'Только записи с этими id: так можно получить названия известных id, не листая страницы. Сочетается с остальными фильтрами по «И»; архивные скрыты по умолчанию — для них задайте фильтр архива «все».',
);

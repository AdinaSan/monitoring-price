import { z } from 'zod';
import { ISO_WEEK } from '../../../../database/schema/constraints';
import { PERIOD_WEEKS } from '../../../analytics/domain/period-weeks';
import { ANALYTICS_EXAMPLE } from '../../../analytics/dto/analytics-refs.dto';
import { ISO_YEAR } from '../../../wave-weeks/dto/wave-week.dto';
import {
  OperatorRatingSort,
  PriceComparison,
  WidgetFilter,
} from '../../widget.enums';
import { WIDGET_LIMIT } from '../../widgets.constants';

const id = (description: string, example: string) =>
  z.uuid().optional().meta({ description, example });

/**
 * Фильтры виджета в раскладке — те же параметры, что у `GET /admin/widgets/{type}`, но JSON
 * (числа — числами) и без значений по умолчанию: не заданный фильтр берёт умолчание эндпоинта.
 */
export const WIDGET_FILTER_FIELDS = {
  region_id: id('Регион (`region_id`).', ANALYTICS_EXAMPLE.regionId),
  basket_id: id('Корзина (`basket_id`).', ANALYTICS_EXAMPLE.basketId),
  sku_id: id('SKU (`sku_id`).', ANALYTICS_EXAMPLE.skuId),
  chain_id: id('Сеть (`chain_id`).', ANALYTICS_EXAMPLE.chainId),
  category_id: id('Категория (`category_id`).', ANALYTICS_EXAMPLE.categoryId),
  wave_id: id(
    'Одна волна (`wave_id`); не задана вместе с неделей — последняя волна.',
    '019a8d2e-4c10-7f00-8000-000000000051',
  ),
  iso_year: z.int().min(ISO_YEAR.min).max(ISO_YEAR.max).optional().meta({
    description: 'ISO-год недели (`iso_year`), только вместе с `number`.',
    example: 2026,
  }),
  number: z.int().min(ISO_WEEK.min).max(ISO_WEEK.max).optional().meta({
    description: 'Номер волны (`number`), только вместе с `iso_year`.',
    example: 51,
  }),
  weeks: z.int().min(PERIOD_WEEKS.min).max(PERIOD_WEEKS.max).optional().meta({
    description: 'Последние N недель (`weeks`).',
    example: PERIOD_WEEKS.default,
  }),
  compare: z.enum(PriceComparison).optional().meta({
    description: 'С чем сравнивать цену (`compare`).',
    example: PriceComparison.PreviousWave,
  }),
  limit: z.int().min(WIDGET_LIMIT.min).max(WIDGET_LIMIT.max).optional().meta({
    description: 'Сколько позиций показать (`limit`).',
    example: WIDGET_LIMIT.default,
  }),
  sort: z.enum(OperatorRatingSort).optional().meta({
    description: 'Сортировка рейтинга (`sort`).',
    example: OperatorRatingSort.Rows,
  }),
} as const;

export type WidgetFilterKey = keyof typeof WIDGET_FILTER_FIELDS;

/** Какие ключи `filters` разрешает фильтр каталога. */
export const FILTER_KEYS: Readonly<
  Record<WidgetFilter, readonly WidgetFilterKey[]>
> = {
  [WidgetFilter.RegionId]: ['region_id'],
  [WidgetFilter.BasketId]: ['basket_id'],
  [WidgetFilter.SkuId]: ['sku_id'],
  [WidgetFilter.ChainId]: ['chain_id'],
  [WidgetFilter.CategoryId]: ['category_id'],
  [WidgetFilter.Wave]: ['wave_id', 'iso_year', 'number'],
  [WidgetFilter.Weeks]: ['weeks'],
  [WidgetFilter.Compare]: ['compare'],
  [WidgetFilter.Limit]: ['limit'],
  [WidgetFilter.Sort]: ['sort'],
};

export const WidgetFiltersSchema = z.strictObject(WIDGET_FILTER_FIELDS).meta({
  id: 'WidgetFilters',
  description:
    'Фильтры виджета: только те, что перечислены у типа в каталоге (`GET /admin/widgets` → `filters`); лишний ключ, отсутствующий обязательный (`required = true`) или неполная неделя — 422. Пустой объект — все по умолчанию.',
});

export type WidgetFilters = z.infer<typeof WidgetFiltersSchema>;

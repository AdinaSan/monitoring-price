import { z } from 'zod';
import {
  WidgetCategory,
  WidgetFilter,
  WidgetSize,
  WidgetType,
} from '../widget.enums';
import { WIDGET_CATALOG, WIDGET_I18N_PREFIX } from './widget-catalog';

export const WidgetTypeSchema = z.enum(WidgetType).meta({
  id: 'WidgetType',
  description:
    'Тип виджета: `sku_price_history` — история цены SKU, `sku_chain_prices` — цена SKU по сетям, `top_risers` — самые подорожавшие, `basket_cost` — стоимость корзины, `category_prices` — цены по категориям, `promo_share` — доля промо, `competitor_promos` — промо конкурентов по SKU, `region_comparison` — сравнение регионов, `wave_coverage` — покрытие волны, `operator_rating` — рейтинг операторов, `operator_visits` — где собирали, `input_quality` — качество ввода.',
  example: WidgetType.TopRisers,
});

export const WidgetSizeSchema = z.enum(WidgetSize).meta({
  id: 'WidgetSize',
  description:
    'Размер на дашборде: `narrow` — узкий (треть), `half` — половина, `full` — во всю ширину. На мобильных все виджеты во всю ширину.',
  example: WidgetSize.Half,
});

const WidgetFilterSpecSchema = z
  .object({
    key: z.enum(WidgetFilter).meta({
      description:
        'Фильтр — имя query-параметра эндпоинта виджета и ключ в `filters` раскладки: `region_id`, `basket_id`, `sku_id`, `chain_id`, `category_id`, `wave` (`wave_id` или `iso_year` + `number`), `weeks`, `compare`, `limit`, `sort`.',
      example: WidgetFilter.RegionId,
    }),
    required: z.boolean().meta({
      description:
        '`true` — без него виджет не показать (например, SKU у истории цены): спросите при добавлении.',
      example: false,
    }),
  })
  .meta({ id: 'WidgetFilterSpec', description: 'Фильтр виджета.' });

export const WidgetCatalogItemSchema = z
  .object({
    type: WidgetTypeSchema,
    category: z.enum(WidgetCategory).meta({
      description:
        'Раздел каталога: `prices` — цены и SKU, `categories` — категории и корзины, `geo` — маркеты и регионы, `collection` — сбор и проверка, `operators` — операторы.',
      example: WidgetCategory.Prices,
    }),
    title_key: z.string().meta({
      description: 'Ключ i18n названия в админке.',
      example: 'widgets.top_risers.title',
    }),
    description_key: z.string().meta({
      description: 'Ключ i18n описания в админке.',
      example: 'widgets.top_risers.description',
    }),
    sizes: z.array(WidgetSizeSchema).meta({
      description: 'Допустимые размеры; другой размер в раскладке — 422.',
    }),
    default_size: WidgetSizeSchema,
    filters: z.array(WidgetFilterSpecSchema).meta({
      description: 'Фильтры, которые понимает виджет (настройки виджета).',
    }),
    endpoint: z.string().meta({
      description: 'Путь данных виджета.',
      example: '/api/v1/admin/widgets/top_risers',
    }),
  })
  .meta({ id: 'WidgetCatalogItem', description: 'Виджет каталога.' });

export const WidgetCatalogSchema = z
  .object({
    items: z.array(WidgetCatalogItemSchema).meta({
      description: 'Все виджеты в порядке показа в каталоге.',
    }),
  })
  .meta({ id: 'WidgetCatalog', description: 'Каталог виджетов дашборда.' });

export type WidgetCatalog = z.infer<typeof WidgetCatalogSchema>;

/** Каталог для ответа API; `apiPrefix` — `/api/v1/admin/widgets`. */
export function widgetCatalog(apiPrefix: string): WidgetCatalog {
  return {
    items: Object.values(WidgetType).map((type) => {
      const definition = WIDGET_CATALOG[type];
      return {
        type,
        category: definition.category,
        title_key: `${WIDGET_I18N_PREFIX}.${type}.title`,
        description_key: `${WIDGET_I18N_PREFIX}.${type}.description`,
        sizes: [...definition.sizes],
        default_size: definition.defaultSize,
        filters: definition.filters.map((filter) => ({ ...filter })),
        endpoint: `${apiPrefix}/${type}`,
      };
    }),
  };
}

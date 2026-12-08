import {
  WidgetCategory,
  WidgetFilter,
  WidgetSize,
  WidgetType,
} from '../widget.enums';

/** Фильтр в каталоге: обязателен ли он для показа виджета. */
export interface WidgetFilterSpec {
  key: WidgetFilter;
  required: boolean;
}

export interface WidgetDefinition {
  category: WidgetCategory;
  sizes: readonly WidgetSize[];
  defaultSize: WidgetSize;
  filters: readonly WidgetFilterSpec[];
}

const ALL_SIZES = [
  WidgetSize.Narrow,
  WidgetSize.Half,
  WidgetSize.Full,
] as const;
/** Таблицы и сетки не помещаются в узкую колонку. */
const WIDE_SIZES = [WidgetSize.Half, WidgetSize.Full] as const;

const optional = (...keys: WidgetFilter[]): WidgetFilterSpec[] =>
  keys.map((key) => ({ key, required: false }));
const SKU: WidgetFilterSpec = { key: WidgetFilter.SkuId, required: true };

const WAVE_SCOPE = optional(
  WidgetFilter.Wave,
  WidgetFilter.RegionId,
  WidgetFilter.BasketId,
);
const OPERATORS = [...WAVE_SCOPE, ...optional(WidgetFilter.Limit)];

/** Префикс ключей i18n админки: `widgets.<type>.title`, `widgets.<type>.description`. */
export const WIDGET_I18N_PREFIX = 'widgets';

/**
 * Каталог виджетов (ТЗ §5, макет Widgets.dc.html): раздел, допустимые размеры и фильтры.
 * Порядок ключей — порядок показа в каталоге.
 */
export const WIDGET_CATALOG: Readonly<Record<WidgetType, WidgetDefinition>> = {
  [WidgetType.SkuPriceHistory]: {
    category: WidgetCategory.Prices,
    sizes: WIDE_SIZES,
    defaultSize: WidgetSize.Half,
    filters: [
      SKU,
      ...optional(
        WidgetFilter.ChainId,
        WidgetFilter.RegionId,
        WidgetFilter.BasketId,
        WidgetFilter.Weeks,
      ),
    ],
  },
  [WidgetType.SkuChainPrices]: {
    category: WidgetCategory.Prices,
    sizes: ALL_SIZES,
    defaultSize: WidgetSize.Half,
    filters: [SKU, ...WAVE_SCOPE],
  },
  [WidgetType.TopRisers]: {
    category: WidgetCategory.Prices,
    sizes: ALL_SIZES,
    defaultSize: WidgetSize.Half,
    filters: [
      ...WAVE_SCOPE,
      ...optional(
        WidgetFilter.CategoryId,
        WidgetFilter.Compare,
        WidgetFilter.Limit,
      ),
    ],
  },
  [WidgetType.BasketCost]: {
    category: WidgetCategory.Categories,
    sizes: ALL_SIZES,
    defaultSize: WidgetSize.Half,
    filters: optional(
      WidgetFilter.RegionId,
      WidgetFilter.BasketId,
      WidgetFilter.Weeks,
    ),
  },
  [WidgetType.CategoryPrices]: {
    category: WidgetCategory.Categories,
    sizes: ALL_SIZES,
    defaultSize: WidgetSize.Half,
    filters: [...WAVE_SCOPE, ...optional(WidgetFilter.Compare)],
  },
  [WidgetType.PromoShare]: {
    category: WidgetCategory.Categories,
    sizes: ALL_SIZES,
    defaultSize: WidgetSize.Half,
    filters: WAVE_SCOPE,
  },
  [WidgetType.CompetitorPromos]: {
    category: WidgetCategory.Prices,
    sizes: WIDE_SIZES,
    defaultSize: WidgetSize.Full,
    filters: [
      SKU,
      ...optional(
        WidgetFilter.ChainId,
        WidgetFilter.RegionId,
        WidgetFilter.Weeks,
        WidgetFilter.Limit,
      ),
    ],
  },
  [WidgetType.RegionComparison]: {
    category: WidgetCategory.Geo,
    sizes: ALL_SIZES,
    defaultSize: WidgetSize.Half,
    filters: optional(WidgetFilter.Wave, WidgetFilter.BasketId),
  },
  [WidgetType.WaveCoverage]: {
    category: WidgetCategory.Collection,
    sizes: ALL_SIZES,
    defaultSize: WidgetSize.Narrow,
    filters: WAVE_SCOPE,
  },
  [WidgetType.OperatorRating]: {
    category: WidgetCategory.Operators,
    sizes: WIDE_SIZES,
    defaultSize: WidgetSize.Half,
    filters: [...OPERATORS, ...optional(WidgetFilter.Sort)],
  },
  [WidgetType.OperatorVisits]: {
    category: WidgetCategory.Operators,
    sizes: ALL_SIZES,
    defaultSize: WidgetSize.Half,
    filters: OPERATORS,
  },
  [WidgetType.InputQuality]: {
    category: WidgetCategory.Operators,
    sizes: ALL_SIZES,
    defaultSize: WidgetSize.Half,
    filters: OPERATORS,
  },
};

export function isSizeAllowed(type: WidgetType, size: WidgetSize): boolean {
  return WIDGET_CATALOG[type].sizes.includes(size);
}

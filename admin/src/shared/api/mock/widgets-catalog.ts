import type {
  AdminRole,
  LayoutWidget,
  WidgetCatalog,
  WidgetCatalogItem,
  WidgetFilterKey,
  WidgetFilters,
  WidgetSize,
  WidgetType,
} from "../types";

/**
 * Копия каталога виджетов бэкенда (`backend/src/modules/widgets/catalog/widget-catalog.ts`):
 * раздел, допустимые размеры, размер по умолчанию и фильтры. При изменении каталога на бэкенде
 * эту копию нужно обновить вручную.
 */
type Definition = Pick<WidgetCatalogItem, "category" | "sizes" | "default_size" | "filters">;

const ALL: WidgetSize[] = ["narrow", "half", "full"];
const WIDE: WidgetSize[] = ["half", "full"];
const optional = (...keys: WidgetFilterKey[]) => keys.map((key) => ({ key, required: false }));
const SKU = { key: "sku_id", required: true } as const;
const WAVE_SCOPE = optional("wave", "region_id", "basket_id");
const OPERATORS = [...WAVE_SCOPE, ...optional("limit")];

const DEFINITIONS: Readonly<Record<WidgetType, Definition>> = {
  sku_price_history: {
    category: "prices",
    sizes: WIDE,
    default_size: "half",
    filters: [SKU, ...optional("chain_id", "region_id", "basket_id", "weeks")],
  },
  sku_chain_prices: {
    category: "prices",
    sizes: ALL,
    default_size: "half",
    filters: [SKU, ...WAVE_SCOPE],
  },
  top_risers: {
    category: "prices",
    sizes: ALL,
    default_size: "half",
    filters: [...WAVE_SCOPE, ...optional("category_id", "compare", "limit")],
  },
  basket_cost: {
    category: "categories",
    sizes: ALL,
    default_size: "half",
    filters: optional("region_id", "basket_id", "weeks"),
  },
  category_prices: {
    category: "categories",
    sizes: ALL,
    default_size: "half",
    filters: [...WAVE_SCOPE, ...optional("compare")],
  },
  promo_share: { category: "categories", sizes: ALL, default_size: "half", filters: WAVE_SCOPE },
  competitor_promos: {
    category: "prices",
    sizes: WIDE,
    default_size: "full",
    filters: [SKU, ...optional("chain_id", "region_id", "weeks", "limit")],
  },
  region_comparison: {
    category: "geo",
    sizes: ALL,
    default_size: "half",
    filters: optional("wave", "basket_id"),
  },
  wave_coverage: {
    category: "collection",
    sizes: ALL,
    default_size: "narrow",
    filters: WAVE_SCOPE,
  },
  operator_rating: {
    category: "operators",
    sizes: WIDE,
    default_size: "half",
    filters: [...OPERATORS, ...optional("sort")],
  },
  operator_visits: { category: "operators", sizes: ALL, default_size: "half", filters: OPERATORS },
  input_quality: { category: "operators", sizes: ALL, default_size: "half", filters: OPERATORS },
};

const TYPES = Object.keys(DEFINITIONS).filter((key): key is WidgetType => key in DEFINITIONS);

export function isWidgetType(value: string): value is WidgetType {
  return TYPES.some((type) => type === value);
}

export function buildCatalog(): WidgetCatalog {
  return {
    items: TYPES.map((type) => ({
      type,
      ...DEFINITIONS[type],
      sizes: [...DEFINITIONS[type].sizes],
      filters: DEFINITIONS[type].filters.map((filter) => ({ ...filter })),
      title_key: `widgets.${type}.title`,
      description_key: `widgets.${type}.description`,
      endpoint: `/api/v1/admin/widgets/${type}`,
    })),
  };
}

const widget = (type: WidgetType, size?: WidgetSize): LayoutWidget => ({
  id: `default-${type}`,
  type,
  size: size ?? DEFINITIONS[type].default_size,
  filters: {},
});

/** Раскладки по умолчанию для ролей — как `default-layouts.ts` бэкенда. */
export function defaultLayout(role: AdminRole): LayoutWidget[] {
  switch (role) {
    case "manager":
      return [
        widget("wave_coverage"),
        widget("input_quality"),
        widget("operator_rating"),
        widget("operator_visits"),
        widget("top_risers"),
      ];
    case "approver":
      return [
        widget("wave_coverage"),
        widget("top_risers"),
        widget("category_prices"),
        widget("promo_share"),
        widget("basket_cost", "full"),
      ];
    case "super":
      return [
        widget("wave_coverage"),
        widget("region_comparison"),
        widget("basket_cost"),
        widget("top_risers"),
        widget("promo_share"),
        widget("operator_rating"),
      ];
  }
}

/** Ключи `filters`, которые покрывает фильтр каталога (`wave` — три поля). */
const FILTER_FIELDS: Readonly<Record<WidgetFilterKey, readonly (keyof WidgetFilters)[]>> = {
  region_id: ["region_id"],
  basket_id: ["basket_id"],
  sku_id: ["sku_id"],
  chain_id: ["chain_id"],
  category_id: ["category_id"],
  wave: ["wave_id", "iso_year", "number"],
  weeks: ["weeks"],
  compare: ["compare"],
  limit: ["limit"],
  sort: ["sort"],
};

const ALL_FIELDS = Object.values(FILTER_FIELDS).flat();

export interface LayoutIssue {
  path: string;
  code: string;
  message: string;
}

/** Проверки `PUT /admin/dashboard/layout` для одного виджета — как `widget-layout-rules.ts`. */
export function widgetIssues(item: LayoutWidget, index: number): LayoutIssue[] {
  const definition = DEFINITIONS[item.type];
  const at = (path: string, message: string) => ({
    path: `widgets.${String(index)}.${path}`,
    code: "invalid",
    message,
  });
  const issues: LayoutIssue[] = [];
  if (!definition.sizes.includes(item.size)) {
    issues.push(at("size", "size is not allowed for this widget type"));
  }
  const allowed = new Set(definition.filters.flatMap((filter) => FILTER_FIELDS[filter.key]));
  const defined = ALL_FIELDS.filter((key) => item.filters[key] !== undefined);
  for (const key of defined) {
    if (!allowed.has(key)) issues.push(at(`filters.${key}`, "filter is not supported"));
  }
  for (const filter of definition.filters.filter((spec) => spec.required)) {
    for (const key of FILTER_FIELDS[filter.key]) {
      if (!defined.includes(key)) issues.push(at(`filters.${key}`, "filter is required"));
    }
  }
  const { iso_year: isoYear, number, wave_id: waveId } = item.filters;
  if ((isoYear === undefined) !== (number === undefined)) {
    issues.push(at("filters.number", "iso_year and number go together"));
  }
  if (waveId !== undefined && isoYear !== undefined) {
    issues.push(at("filters.wave_id", "wave_id excludes iso_year and number"));
  }
  return issues;
}

import type { DashboardPeriod } from "@/entities/dashboard";
import type { WidgetCatalogItem, WidgetFilterKey, WidgetFilters } from "@/shared/api";

/** Поля `filters`, которые задаёт фильтр каталога (`wave` — `wave_id` или пара `iso_year` + `number`). */
export const FILTER_FIELDS: Readonly<Record<WidgetFilterKey, readonly (keyof WidgetFilters)[]>> = {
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

/** Порядок полей в настройках виджета: сначала обязательный SKU, затем охват, период и вид. */
export const FILTER_ORDER: readonly WidgetFilterKey[] = [
  "sku_id",
  "region_id",
  "basket_id",
  "chain_id",
  "category_id",
  "wave",
  "weeks",
  "compare",
  "sort",
  "limit",
];

export function supportsFilter(item: WidgetCatalogItem, key: WidgetFilterKey): boolean {
  return item.filters.some((filter) => filter.key === key);
}

/** Фильтры виджета в порядке показа. */
export function orderedFilters(item: WidgetCatalogItem): WidgetFilterKey[] {
  return FILTER_ORDER.filter((key) => supportsFilter(item, key));
}

const isSet = (filters: WidgetFilters, key: WidgetFilterKey) =>
  key === "wave"
    ? filters.wave_id !== undefined ||
      (filters.iso_year !== undefined && filters.number !== undefined)
    : FILTER_FIELDS[key].every((field) => filters[field] !== undefined);

/** Обязательные фильтры, которые ещё не заданы (например, SKU у истории цены). */
export function missingRequired(
  item: WidgetCatalogItem,
  filters: WidgetFilters,
): WidgetFilterKey[] {
  return item.filters
    .filter((filter) => filter.required && !isSet(filters, filter.key))
    .map((filter) => filter.key);
}

/** Только поля, которые понимает виджет, без пустых значений — так раскладка проходит проверку. */
export function cleanFilters(item: WidgetCatalogItem, filters: WidgetFilters): WidgetFilters {
  const allowed = new Set(item.filters.flatMap((filter) => FILTER_FIELDS[filter.key]));
  const result: WidgetFilters = {};
  for (const key of FILTER_ORDER.flatMap((filterKey) => FILTER_FIELDS[filterKey])) {
    if (allowed.has(key) && filters[key] !== undefined)
      Object.assign(result, { [key]: filters[key] });
  }
  return result;
}

/** В настройках виджета закреплён свой сбор (или неделя): общий период дашборда на него не действует. */
export function hasPinnedWave(item: WidgetCatalogItem, filters: WidgetFilters): boolean {
  return supportsFilter(item, "wave") && isSet(filters, "wave");
}

/**
 * Фильтры запроса данных: регион не задан в виджете — берётся регион шапки (если виджет его понимает),
 * не закреплён сбор — неделя из панели периода; «Период графиков» заменяет длину ряда виджета.
 */
export function effectiveFilters(
  item: WidgetCatalogItem,
  filters: WidgetFilters,
  headerRegionId: string | null,
  period?: DashboardPeriod,
): WidgetFilters {
  const result = { ...filters };
  if (
    result.region_id === undefined &&
    headerRegionId !== null &&
    supportsFilter(item, "region_id")
  ) {
    result.region_id = headerRegionId;
  }
  if (period?.week && supportsFilter(item, "wave") && !isSet(filters, "wave")) {
    result.iso_year = period.week.isoYear;
    result.number = period.week.number;
  }
  if (period && period.trendWeeks !== null && supportsFilter(item, "weeks")) {
    result.weeks = period.trendWeeks;
  }
  return result;
}

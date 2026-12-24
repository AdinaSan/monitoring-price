import type {
  CategoryPricesWidget,
  PromoShareWidget,
  TopRisersWidget,
  WaveCoverageWidget,
  WidgetFilters,
} from "../types";
import type { MockContext } from "./context";
import { countTasks } from "./dashboard-summary";
import { MOCK_SKUS } from "./monitoring-rows";
import { chainRef, monitoringSku, type WidgetSources } from "./widgets-refs";
import {
  averageOf,
  emptyReason,
  emptyUnless,
  isPriced,
  isPromoRow,
  percent,
  round1,
  waveEntry,
  waveScope,
  type WaveScope,
} from "./widgets-scope";

const PERCENT = 100;
const DEFAULT_LIMIT = 10;
/** «К месяцу»: цена месячной давности ниже прошлой волны — рост виден сильнее. */
const MONTH_FACTOR = 0.97;

/** «Покрытие волны»: задания по статусам, доля собранных и утверждённых — всего и по корзинам. */
export function buildCoverage(
  ctx: MockContext,
  sources: WidgetSources,
  filters: WidgetFilters,
): WaveCoverageWidget {
  const scope = waveScope(ctx, sources, filters);
  const share = (tasks: WaveScope["tasks"]) => {
    const counts = countTasks(tasks);
    return {
      tasks: counts,
      collected_percent: percent(counts.collected + counts.approved, counts.total),
      approved_percent: percent(counts.approved, counts.total),
    };
  };
  return {
    type: "wave_coverage",
    empty_reason: emptyUnless(scope, scope.tasks.length > 0, "no_collections"),
    wave: scope.wave,
    ...share(scope.tasks),
    stores: new Set(scope.tasks.map((task) => task.store.id)).size,
    baskets: scope.waves.map((wave) => ({
      basket: wave.basket,
      ...waveEntry(wave),
      ...share(scope.tasks.filter((task) => task.waveId === wave.id)),
    })),
  };
}

/** «Доля промо»: строки с ценой и из них по акции — всего и по сетям. */
export function buildPromoShare(
  ctx: MockContext,
  sources: WidgetSources,
  filters: WidgetFilters,
): PromoShareWidget {
  const scope = waveScope(ctx, sources, filters);
  const names = [...new Set(scope.tasks.map((task) => task.store.chain_name))];
  const tally = (tasks: WaveScope["tasks"]) => {
    const rows = tasks.flatMap((task) => task.rows.filter(isPriced));
    const promo = rows.filter(isPromoRow).length;
    return { rows: rows.length, promo_rows: promo, share_percent: percent(promo, rows.length) };
  };
  const total = tally(scope.tasks);
  return {
    type: "promo_share",
    empty_reason: emptyReason(scope, total.rows > 0),
    wave: scope.wave,
    total,
    chains: names.map((name) => {
      const tasks = scope.tasks.filter((task) => task.store.chain_name === name);
      const kind = tasks[0]?.store.kind ?? "chain";
      return { chain: chainRef(sources, name, kind), ...tally(tasks) };
    }),
  };
}

interface SkuChange {
  index: number;
  previous: number | null;
  current: number | null;
  change: number | null;
  stores: number;
}

/** Средняя цена SKU в волне и «до»: прошлая волна или месяц назад. */
function skuChanges(scope: WaveScope, compare: WidgetFilters["compare"]): SkuChange[] {
  const factor = compare === "month" ? MONTH_FACTOR : 1;
  return MOCK_SKUS.map((_, index) => {
    const rows = scope.tasks
      .flatMap((task) => task.rows.filter(isPriced))
      .filter((row) => row.skuName === MOCK_SKUS[index]?.name);
    const current = averageOf(rows.map((row) => row.shelfPrice));
    const previous = averageOf(
      rows.flatMap((row) => (row.previousPrice === null ? [] : [row.previousPrice * factor])),
    );
    const change =
      current !== null && previous !== null
        ? round1(((current - previous) / previous) * PERCENT)
        : null;
    return {
      index,
      previous: previous === null ? null : Math.round(previous),
      current: current === null ? null : Math.round(current),
      change,
      stores: rows.length,
    };
  }).filter((item) => item.stores > 0);
}

/** «Самые подорожавшие»: топ SKU по росту цены к прошлой волне или месяцу. */
export function buildTopRisers(
  ctx: MockContext,
  sources: WidgetSources,
  filters: WidgetFilters,
): TopRisersWidget {
  const scope = waveScope(ctx, sources, filters);
  const compare = filters.compare ?? "previous_wave";
  const items = skuChanges(scope, compare)
    .map((item) => ({ item, sku: monitoringSku(item.index) }))
    .filter(
      ({ sku }) => filters.category_id === undefined || sku?.category?.id === filters.category_id,
    )
    .sort((a, b) => (b.item.change ?? -Infinity) - (a.item.change ?? -Infinity))
    .slice(0, filters.limit ?? DEFAULT_LIMIT);
  const rising = items.filter(({ item }) => (item.change ?? 0) > 0).length > 0;
  return {
    type: "top_risers",
    empty_reason: emptyReason(scope, items.length > 0) ?? (rising ? null : "no_price_rise"),
    wave: scope.wave,
    compare,
    items: items.flatMap(({ item, sku }) =>
      sku
        ? [
            {
              sku: { id: sku.id, code: sku.code, name: sku.name },
              category: sku.category,
              previous_price: item.previous,
              current_price: item.current,
              change_percent: item.change,
              stores: item.stores,
            },
          ]
        : [],
    ),
  };
}

/** «Цены по категориям»: средний рост цен категории, сколько SKU подорожало и подешевело. */
export function buildCategoryPrices(
  ctx: MockContext,
  sources: WidgetSources,
  filters: WidgetFilters,
): CategoryPricesWidget {
  const scope = waveScope(ctx, sources, filters);
  const compare = filters.compare ?? "previous_wave";
  const changes = skuChanges(scope, compare).map((item) => ({
    item,
    category: monitoringSku(item.index)?.category ?? null,
  }));
  const ids = [...new Set(changes.map(({ category }) => category?.id ?? null))];
  return {
    type: "category_prices",
    empty_reason: emptyReason(scope, changes.length > 0),
    wave: scope.wave,
    compare,
    categories: ids
      .map((id) => {
        const group = changes.filter(({ category }) => (category?.id ?? null) === id);
        const values = group.flatMap(({ item }) => (item.change === null ? [] : [item.change]));
        const average = averageOf(values);
        return {
          category: group[0]?.category ?? null,
          skus: group.length,
          change_percent: average === null ? null : round1(average),
          rising: values.filter((value) => value > 0).length,
          falling: values.filter((value) => value < 0).length,
        };
      })
      .sort((a, b) => (b.change_percent ?? -Infinity) - (a.change_percent ?? -Infinity)),
  };
}

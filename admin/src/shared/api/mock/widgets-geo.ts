import type {
  BasketCostWidget,
  RegionComparisonWidget,
  SkuChainPricesWidget,
  WidgetFilters,
} from "../types";
import type { MockContext } from "./context";
import { MOCK_REGIONS } from "./seed";
import {
  chainRef,
  findSku,
  hashOf,
  randomFrom,
  weekAxis,
  type WidgetSources,
} from "./widgets-refs";
import {
  averageOf,
  emptyReason,
  isPriced,
  isPromoRow,
  waveEntry,
  waveScope,
  widgetUser,
} from "./widgets-scope";
import { skuTimeline } from "./widgets-timeline";

const DEFAULT_WEEKS = 12;
const BASKET_BASE_MIN = 900_000;
const BASKET_BASE_SPREAD = 600_000;
const BASKET_TREND = 0.006;
const BASKET_NOISE = 0.01;
const BASKET_SKUS = 40;
const SKIP_EVERY = 5;
const LAST_WEEKS = 1;

/** «Сравнение регионов»: стоимость корзины по регионам — по общим SKU и по всем найденным. */
export function buildRegionComparison(
  ctx: MockContext,
  sources: WidgetSources,
  filters: WidgetFilters,
): RegionComparisonWidget {
  const scope = waveScope(ctx, sources, { ...filters, region_id: undefined });
  return {
    type: "region_comparison",
    empty_reason: emptyReason(
      scope,
      scope.tasks.some((task) => task.rows.some(isPriced)),
    ),
    wave: scope.wave,
    baskets: scope.waves.map((wave) => {
      const tasks = scope.tasks.filter((task) => task.waveId === wave.id);
      const regionIds = [...new Set(tasks.map((task) => task.regionId))];
      const pricesOf = (regionId: string) => {
        const map = new Map<string, number[]>();
        for (const row of tasks
          .filter((task) => task.regionId === regionId)
          .flatMap((task) => task.rows.filter(isPriced))) {
          map.set(row.skuId, [...(map.get(row.skuId) ?? []), row.shelfPrice]);
        }
        return map;
      };
      const byRegion = regionIds.map((id) => ({ id, prices: pricesOf(id) }));
      const common = [...(byRegion[0]?.prices.keys() ?? [])].filter((sku) =>
        byRegion.every((region) => region.prices.has(sku)),
      );
      const sum = (prices: Map<string, number[]>, skus: readonly string[]) =>
        skus.length === 0
          ? null
          : Math.round(
              skus.reduce((total, sku) => total + (averageOf(prices.get(sku) ?? []) ?? 0), 0),
            );
      return {
        basket: wave.basket,
        ...waveEntry(wave),
        common_skus: common.length,
        regions: byRegion.flatMap(({ id, prices }) => {
          const region = MOCK_REGIONS.find((item) => item.id === id);
          if (!region) return [];
          return [
            {
              region,
              cost: sum(prices, common),
              cost_all_found: sum(prices, [...prices.keys()]),
              skus_found: prices.size,
            },
          ];
        }),
      };
    }),
  };
}

/** «Цена SKU по сетям»: средняя, мин и макс по маркетам сети в волне, сколько маркетов и где акция. */
export function buildChainPrices(
  ctx: MockContext,
  sources: WidgetSources,
  filters: WidgetFilters,
): SkuChainPricesWidget {
  const sku = findSku(filters.sku_id ?? "");
  const scope = waveScope(ctx, sources, filters);
  const rows = scope.tasks.flatMap((task) =>
    task.rows
      .filter(isPriced)
      .filter((row) => row.skuId === sku.id)
      .map((row) => ({ task, row })),
  );
  const names = [...new Set(rows.map(({ task }) => task.store.chain_name))];
  const fromWorld = names.map((name) => {
    const own = rows.filter(({ task }) => task.store.chain_name === name);
    const prices = own.map(({ row }) => row.shelfPrice);
    const average = averageOf(prices);
    return {
      chain: chainRef(sources, name, own[0]?.task.store.kind ?? "chain"),
      price: average === null ? null : Math.round(average),
      min_price: Math.min(...prices),
      max_price: Math.max(...prices),
      stores: own.length,
      promo_stores: own.filter(({ row }) => isPromoRow(row)).length,
    };
  });
  const chains =
    fromWorld.length > 0 || scope.wave === null
      ? fromWorld
      : skuTimeline(sources, sku, LAST_WEEKS, null).map((line) => {
          const cell = line.cells[0] ?? null;
          return {
            chain: line.chain,
            price: cell?.price ?? null,
            min_price: cell?.price ?? null,
            max_price: cell?.regular ?? null,
            stores: cell ? 1 : 0,
            promo_stores: cell?.promo ? 1 : 0,
          };
        });
  const sorted = chains
    .flatMap((item) => (item.price === null ? [] : [item.price]))
    .sort((a, b) => a - b);
  return {
    type: "sku_chain_prices",
    empty_reason: emptyReason(scope, chains.length > 0),
    sku: { id: sku.id, code: sku.code, name: sku.name },
    wave: scope.wave,
    chains: chains.sort((a, b) => (b.price ?? 0) - (a.price ?? 0)),
    median_price: sorted.length === 0 ? null : (sorted[Math.floor(sorted.length / 2)] ?? null),
  };
}

/** «Стоимость корзины»: сумма корзины по неделям периода; неделя без волны корзины — `null`. */
export function buildBasketCost(
  ctx: MockContext,
  sources: WidgetSources,
  filters: WidgetFilters,
): BasketCostWidget {
  widgetUser(ctx, filters.region_id);
  const axis = weekAxis(sources.world, filters.weeks ?? DEFAULT_WEEKS);
  const refs = new Map(sources.world.waves.map((wave) => [wave.basket.id, wave.basket]));
  const baskets = [...refs.values()].filter(
    (basket) => filters.basket_id === undefined || basket.id === filters.basket_id,
  );
  return {
    type: "basket_cost",
    empty_reason: axis.length > 0 && baskets.length > 0 ? null : "no_collections",
    weeks: axis,
    baskets: baskets.map((basket, basketIndex) => {
      const random = randomFrom(hashOf(`${basket.id}:${filters.region_id ?? "all"}`));
      const base = BASKET_BASE_MIN + random() * BASKET_BASE_SPREAD;
      return {
        basket,
        points: axis.map((_, week) => {
          if (basketIndex > 0 && (week + basketIndex) % SKIP_EVERY === 0) return null;
          const found = BASKET_SKUS - Math.floor(random() * 3);
          const cost = base * (1 + BASKET_TREND * week + (random() - 0.5) * BASKET_NOISE);
          return { cost: Math.round(cost / 100) * 100, skus_found: found, skus_total: BASKET_SKUS };
        }),
      };
    }),
  };
}

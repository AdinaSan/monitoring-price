import type { AdminApi } from "../admin-api";
import type { WidgetData } from "../types";
import type { MockStorage } from "./context";

/**
 * Состояния, которых нет в мире мока: `first` — прошёл один сбор и в нём ещё ничего не утверждено (так
 * выглядит система сразу после запуска), `none` — сборов не было. Включается в консоли браузера:
 * `localStorage.setItem('pm-admin-mock-scenario', 'first')` и перезагрузка.
 */
export const SCENARIO_STORAGE_KEY = "pm-admin-mock-scenario";

/** Стоимость корзин за единственный сбор: очень разные суммы, как на стенде заказчика. */
const FIRST_COSTS = [97_359, 21_490] as const;

const lastOf = <T>(items: readonly T[]): T[] => items.slice(-1);

/** Данные виджета, как после первого сбора: ряды из одной недели, сравнивать не с чем. */
function afterFirst(data: WidgetData): WidgetData {
  switch (data.type) {
    case "basket_cost":
      return {
        ...data,
        weeks: lastOf(data.weeks),
        baskets: data.baskets.slice(0, FIRST_COSTS.length).map((item, index) => ({
          ...item,
          points: [{ cost: FIRST_COSTS[index] ?? null, skus_found: 10, skus_total: 12 }],
        })),
      };
    case "sku_price_history":
      return {
        ...data,
        weeks: lastOf(data.weeks),
        series: data.series.map((item) => ({
          ...item,
          prices: [item.last_price],
          first_price: item.last_price,
          change_percent: 0,
        })),
      };
    case "competitor_promos":
      return {
        ...data,
        weeks: lastOf(data.weeks),
        grid: data.grid.map((row) => ({ ...row, cells: lastOf(row.cells) })),
        episodes: [],
        episodes_total: 0,
      };
    case "top_risers":
      return { ...data, empty_reason: "no_earlier_collection", items: [] };
    case "category_prices":
      return { ...data, empty_reason: "no_earlier_collection", categories: [] };
    default:
      return data;
  }
}

/** Ничего не утверждено: официального PI нет, сети ждут утверждения; прошлых сборов из Excel тоже нет. */
function firstCollection(api: AdminApi): AdminApi {
  return {
    ...api,
    getWidgetData: async (type, filters) => afterFirst(await api.getWidgetData(type, filters)),
    listHistoryWaves: async (query) => {
      const page = await api.listHistoryWaves(query);
      return { ...page, items: [] };
    },
    getBasketIndexes: async (query) => {
      const data = await api.getBasketIndexes(query);
      const collected = data.waves.filter((wave) => wave.source === "collected");
      const own = (item: { basket_id: string }) =>
        collected.some((wave) => wave.basket_id === item.basket_id);
      const items = data.items.filter(own);
      if (!data.official) return { ...data, waves: collected, items };
      const waiting = items.flatMap(({ basket_id, chain_id }) =>
        chain_id === null ? [] : [{ basket_id, chain_id, markets: 1 }],
      );
      return {
        ...data,
        waves: collected,
        items: [],
        awaiting_approval: [...waiting, ...data.awaiting_approval.filter(own)],
      };
    },
    getIndexTrend: async (query) => {
      const data = await api.getIndexTrend(query);
      const points = lastOf(data.points);
      const items = data.items.filter((item) => item.number === points[0]?.number);
      return { ...data, points, items: data.official ? [] : items };
    },
    getIndexContributions: async (query) => {
      const data = await api.getIndexContributions(query);
      return data.official ? { ...data, chains: [], items: [] } : data;
    },
  };
}

function noCollections(api: AdminApi): AdminApi {
  return {
    ...api,
    getWidgetData: async (type, filters) => {
      const data = await api.getWidgetData(type, filters);
      return { ...data, empty_reason: "no_collections" };
    },
  };
}

export function withScenario(api: AdminApi, storage: MockStorage | null): AdminApi {
  const scenario = storage?.getItem(SCENARIO_STORAGE_KEY);
  if (scenario === "first") return firstCollection(api);
  return scenario === "none" ? noCollections(api) : api;
}

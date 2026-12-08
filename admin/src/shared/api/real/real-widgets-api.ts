import type { ApiClient } from "@pm/api-client";
import { requireData } from "../client";
import type { WidgetData, WidgetFilters, WidgetType } from "../types-widgets";
import type { WidgetsApi } from "../widgets-api";

/** Виджет с обязательным SKU запрошен без него — ошибка вызывающего, до запроса. */
export class MissingSkuError extends Error {
  constructor(type: WidgetType) {
    super(`Widget ${type} needs sku_id`);
    this.name = "MissingSkuError";
  }
}

function requireSku(type: WidgetType, filters: WidgetFilters): string {
  if (filters.sku_id === undefined) throw new MissingSkuError(type);
  return filters.sku_id;
}

/** Волна (`wave_id` или `iso_year` + `number`), регион и корзина — общий охват волновых виджетов. */
const waveScope = (f: WidgetFilters) => ({
  wave_id: f.wave_id,
  iso_year: f.iso_year,
  number: f.number,
  region_id: f.region_id,
  basket_id: f.basket_id,
});

/** Каждому типу — свой путь сгенерированного клиента и только его query-параметры. */
async function loadWidget(api: ApiClient, type: WidgetType, f: WidgetFilters): Promise<WidgetData> {
  switch (type) {
    case "sku_price_history": {
      const query = { sku_id: requireSku(type, f), chain_id: f.chain_id, region_id: f.region_id };
      return requireData(
        await api.GET("/api/v1/admin/widgets/sku_price_history", {
          params: { query: { ...query, basket_id: f.basket_id, weeks: f.weeks } },
        }),
      );
    }
    case "sku_chain_prices":
      return requireData(
        await api.GET("/api/v1/admin/widgets/sku_chain_prices", {
          params: { query: { sku_id: requireSku(type, f), ...waveScope(f) } },
        }),
      );
    case "top_risers":
      return requireData(
        await api.GET("/api/v1/admin/widgets/top_risers", {
          params: {
            query: {
              ...waveScope(f),
              category_id: f.category_id,
              compare: f.compare,
              limit: f.limit,
            },
          },
        }),
      );
    case "competitor_promos": {
      const query = { sku_id: requireSku(type, f), chain_id: f.chain_id, region_id: f.region_id };
      return requireData(
        await api.GET("/api/v1/admin/widgets/competitor_promos", {
          params: { query: { ...query, weeks: f.weeks, limit: f.limit } },
        }),
      );
    }
    case "basket_cost":
      return requireData(
        await api.GET("/api/v1/admin/widgets/basket_cost", {
          params: { query: { region_id: f.region_id, basket_id: f.basket_id, weeks: f.weeks } },
        }),
      );
    case "category_prices":
      return requireData(
        await api.GET("/api/v1/admin/widgets/category_prices", {
          params: { query: { ...waveScope(f), compare: f.compare } },
        }),
      );
    case "promo_share":
      return requireData(
        await api.GET("/api/v1/admin/widgets/promo_share", { params: { query: waveScope(f) } }),
      );
    case "region_comparison": {
      const query = {
        wave_id: f.wave_id,
        iso_year: f.iso_year,
        number: f.number,
        basket_id: f.basket_id,
      };
      return requireData(
        await api.GET("/api/v1/admin/widgets/region_comparison", { params: { query } }),
      );
    }
    case "wave_coverage":
      return requireData(
        await api.GET("/api/v1/admin/widgets/wave_coverage", { params: { query: waveScope(f) } }),
      );
    case "operator_rating":
      return requireData(
        await api.GET("/api/v1/admin/widgets/operator_rating", {
          params: { query: { ...waveScope(f), limit: f.limit, sort: f.sort } },
        }),
      );
    case "operator_visits":
      return requireData(
        await api.GET("/api/v1/admin/widgets/operator_visits", {
          params: { query: { ...waveScope(f), limit: f.limit } },
        }),
      );
    case "input_quality":
      return requireData(
        await api.GET("/api/v1/admin/widgets/input_quality", {
          params: { query: { ...waveScope(f), limit: f.limit } },
        }),
      );
  }
}

/** Виджеты, раскладка дашборда и история промо поверх сгенерированного клиента. */
export function createRealWidgetsApi(api: ApiClient): WidgetsApi {
  return {
    getWidgetCatalog: async () => requireData(await api.GET("/api/v1/admin/widgets")),
    getWidgetData: (type, filters) => loadWidget(api, type, filters),
    getDashboardLayout: async () => requireData(await api.GET("/api/v1/admin/dashboard/layout")),
    saveDashboardLayout: async (body) =>
      requireData(await api.PUT("/api/v1/admin/dashboard/layout", { body })),
    resetDashboardLayout: async () =>
      requireData(await api.DELETE("/api/v1/admin/dashboard/layout")),
    getPromoHistory: async (query) =>
      requireData(await api.GET("/api/v1/admin/promo-history", { params: { query } })),
  };
}

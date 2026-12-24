import type { ApiClient } from "@pm/api-client";
import type { BasketsApi } from "../baskets-api";
import { requireData } from "../client";

/** Корзины, расписание, конкуренты, маркеты, версии и волны поверх сгенерированного клиента. */
export function createRealBasketsApi(api: ApiClient): BasketsApi {
  return {
    listBaskets: async (query) =>
      requireData(await api.GET("/api/v1/admin/baskets", { params: { query } })),
    listBasketOwnerCandidates: async () =>
      requireData(await api.GET("/api/v1/admin/baskets/owner-candidates")).items,
    getBasket: async (id) =>
      requireData(await api.GET("/api/v1/admin/baskets/{id}", { params: { path: { id } } })),
    createBasket: async (body) => requireData(await api.POST("/api/v1/admin/baskets", { body })),
    updateBasket: async (id, body) =>
      requireData(
        await api.PATCH("/api/v1/admin/baskets/{id}", { params: { path: { id } }, body }),
      ),
    archiveBasket: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/baskets/{id}/archive", { params: { path: { id } } }),
      ),
    restoreBasket: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/baskets/{id}/restore", { params: { path: { id } } }),
      ),
    putBasketSchedule: async (id, body) =>
      requireData(
        await api.PUT("/api/v1/admin/baskets/{id}/schedule", { params: { path: { id } }, body }),
      ),
    listBasketCompetitors: async (id) =>
      requireData(
        await api.GET("/api/v1/admin/baskets/{id}/competitors", { params: { path: { id } } }),
      ).items,
    addBasketCompetitor: async (id, chainId) =>
      requireData(
        await api.POST("/api/v1/admin/baskets/{id}/competitors", {
          params: { path: { id } },
          body: { chain_id: chainId },
        }),
      ).items,
    removeBasketCompetitor: async (id, chainId) => {
      await api.DELETE("/api/v1/admin/baskets/{id}/competitors/{chainId}", {
        params: { path: { id, chainId } },
      });
    },
    listBasketStores: async (id, query) =>
      requireData(
        await api.GET("/api/v1/admin/baskets/{id}/stores", { params: { path: { id }, query } }),
      ),
    bindBasketStores: async (id, selection) =>
      requireData(
        await api.POST("/api/v1/admin/baskets/{id}/stores", {
          params: { path: { id } },
          body: selection,
        }),
      ),
    unbindBasketStores: async (id, selection) =>
      requireData(
        await api.POST("/api/v1/admin/baskets/{id}/stores/unbind", {
          params: { path: { id } },
          body: selection,
        }),
      ),
    listBasketOperators: async (id) =>
      requireData(
        await api.GET("/api/v1/admin/baskets/{id}/operators", { params: { path: { id } } }),
      ).items,
    putBasketOperators: async (id, body) =>
      requireData(
        await api.PUT("/api/v1/admin/baskets/{id}/operators", { params: { path: { id } }, body }),
      ),
    listBasketRegionStores: async (id) =>
      requireData(
        await api.GET("/api/v1/admin/baskets/{id}/region-stores", { params: { path: { id } } }),
      ).items,
    setBasketRegionStore: async (id, regionId, ourStoreId) =>
      requireData(
        await api.PUT("/api/v1/admin/baskets/{id}/region-stores/{regionId}", {
          params: { path: { id, regionId } },
          body: { our_store_id: ourStoreId },
        }),
      ).items,
    removeBasketRegionStore: async (id, regionId) =>
      requireData(
        await api.DELETE("/api/v1/admin/baskets/{id}/region-stores/{regionId}", {
          params: { path: { id, regionId } },
        }),
      ).items,
    listBasketVersions: async (id, page, pageSize) =>
      requireData(
        await api.GET("/api/v1/admin/baskets/{id}/versions", {
          params: { path: { id }, query: { page, page_size: pageSize } },
        }),
      ),
    getBasketVersion: async (id, versionId, query) =>
      requireData(
        await api.GET("/api/v1/admin/baskets/{id}/versions/{versionId}", {
          params: { path: { id, versionId }, query },
        }),
      ),
    compareBasketVersions: async (id, fromId, toId) =>
      requireData(
        await api.GET("/api/v1/admin/baskets/{id}/versions/{fromId}/compare/{toId}", {
          params: { path: { id, fromId, toId } },
        }),
      ),
    getNextWave: async (id) =>
      requireData(
        await api.GET("/api/v1/admin/baskets/{id}/next-wave", { params: { path: { id } } }),
      ),
    listNextWaves: async (basketIds) =>
      requireData(
        await api.GET("/api/v1/admin/waves/next", {
          params: { query: { basket_ids: basketIds.join(",") } },
        }),
      ).items,
    generateWave: async (id, body) =>
      requireData(
        await api.POST("/api/v1/admin/baskets/{id}/waves/generate", {
          params: { path: { id } },
          body,
        }),
      ),
    updateWave: async (id, body) =>
      requireData(await api.PATCH("/api/v1/admin/waves/{id}", { params: { path: { id } }, body })),
    listWaves: async (query) =>
      requireData(await api.GET("/api/v1/admin/waves", { params: { query } })),
  };
}

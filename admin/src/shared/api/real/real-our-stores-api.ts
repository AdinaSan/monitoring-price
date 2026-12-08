import type { ApiClient } from "@pm/api-client";
import { requireData } from "../client";
import type { LocationsApi } from "../locations-api";

type OurStoresApi = Pick<
  LocationsApi,
  | "listOurStores"
  | "getOurStore"
  | "createOurStore"
  | "updateOurStore"
  | "archiveOurStore"
  | "restoreOurStore"
  | "listOurStorePrices"
  | "listOurStorePriceGaps"
  | "upsertOurStorePrices"
  | "removeOurStorePrice"
>;

/** Наши магазины и их цены по позициям корзин. */
export function createRealOurStoresApi(api: ApiClient): OurStoresApi {
  return {
    listOurStores: async (query) =>
      requireData(await api.GET("/api/v1/admin/our-stores", { params: { query } })),
    getOurStore: async (id) =>
      requireData(await api.GET("/api/v1/admin/our-stores/{id}", { params: { path: { id } } })),
    createOurStore: async (body) =>
      requireData(await api.POST("/api/v1/admin/our-stores", { body })),
    updateOurStore: async (id, body) =>
      requireData(
        await api.PATCH("/api/v1/admin/our-stores/{id}", { params: { path: { id } }, body }),
      ),
    archiveOurStore: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/our-stores/{id}/archive", { params: { path: { id } } }),
      ),
    restoreOurStore: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/our-stores/{id}/restore", { params: { path: { id } } }),
      ),
    listOurStorePrices: async (id, query) =>
      requireData(
        await api.GET("/api/v1/admin/our-stores/{id}/prices", {
          params: { path: { id }, query },
        }),
      ),
    listOurStorePriceGaps: async (id, query) =>
      requireData(
        await api.GET("/api/v1/admin/our-stores/{id}/prices/missing", {
          params: { path: { id }, query },
        }),
      ),
    upsertOurStorePrices: async (id, items) => {
      await api.PUT("/api/v1/admin/our-stores/{id}/prices", {
        params: { path: { id } },
        body: { items: [...items] },
      });
    },
    removeOurStorePrice: async (id, basketItemId) => {
      await api.DELETE("/api/v1/admin/our-stores/{id}/prices/{basketItemId}", {
        params: { path: { id, basketItemId } },
      });
    },
  };
}

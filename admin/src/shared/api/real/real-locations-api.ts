import type { ApiClient } from "@pm/api-client";
import { requireData } from "../client";
import type { LocationsApi } from "../locations-api";
import { createRealOurStoresApi } from "./real-our-stores-api";

/** Регионы, города, сети и маркеты конкурентов поверх сгенерированного клиента (+ наши магазины). */
export function createRealLocationsApi(api: ApiClient): LocationsApi {
  return {
    listRegionsAdmin: async (status) =>
      requireData(await api.GET("/api/v1/admin/regions", { params: { query: { status } } })).items,
    createRegion: async (body) => requireData(await api.POST("/api/v1/admin/regions", { body })),
    updateRegion: async (id, body) =>
      requireData(
        await api.PATCH("/api/v1/admin/regions/{id}", { params: { path: { id } }, body }),
      ),
    archiveRegion: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/regions/{id}/archive", { params: { path: { id } } }),
      ),
    restoreRegion: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/regions/{id}/restore", { params: { path: { id } } }),
      ),

    listCities: async (query) =>
      requireData(await api.GET("/api/v1/admin/cities", { params: { query } })),
    createCity: async (body) => requireData(await api.POST("/api/v1/admin/cities", { body })),
    updateCity: async (id, body) =>
      requireData(await api.PATCH("/api/v1/admin/cities/{id}", { params: { path: { id } }, body })),
    archiveCity: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/cities/{id}/archive", { params: { path: { id } } }),
      ),
    restoreCity: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/cities/{id}/restore", { params: { path: { id } } }),
      ),

    listChains: async (query) =>
      requireData(await api.GET("/api/v1/admin/chains", { params: { query } })),
    createChain: async (body) => requireData(await api.POST("/api/v1/admin/chains", { body })),
    updateChain: async (id, body) =>
      requireData(await api.PATCH("/api/v1/admin/chains/{id}", { params: { path: { id } }, body })),
    archiveChain: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/chains/{id}/archive", { params: { path: { id } } }),
      ),
    restoreChain: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/chains/{id}/restore", { params: { path: { id } } }),
      ),

    listStores: async (query) =>
      requireData(await api.GET("/api/v1/admin/stores", { params: { query } })),
    getStore: async (id) =>
      requireData(await api.GET("/api/v1/admin/stores/{id}", { params: { path: { id } } })),
    createStore: async (body) => requireData(await api.POST("/api/v1/admin/stores", { body })),
    updateStore: async (id, body) =>
      requireData(await api.PATCH("/api/v1/admin/stores/{id}", { params: { path: { id } }, body })),
    archiveStore: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/stores/{id}/archive", { params: { path: { id } } }),
      ),
    restoreStore: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/stores/{id}/restore", { params: { path: { id } } }),
      ),
    pairStore: async (id, ourStoreId) =>
      requireData(
        await api.PUT("/api/v1/admin/stores/{id}/our-store", {
          params: { path: { id } },
          body: { our_store_id: ourStoreId },
        }),
      ),
    unpairStore: async (id) =>
      requireData(
        await api.DELETE("/api/v1/admin/stores/{id}/our-store", { params: { path: { id } } }),
      ),
    setStoreRole: async (id, body) =>
      requireData(
        await api.PUT("/api/v1/admin/stores/{id}/role", { params: { path: { id } }, body }),
      ),
    ...createRealOurStoresApi(api),
  };
}

import type { ApiClient } from "@pm/api-client";
import type { BasketSetupApi } from "../basket-setup-api";
import { requireData } from "../client";
import { buildFormData, formDataSerializer } from "./multipart";

/** Мастер корзины и состав из справочника поверх сгенерированного клиента. */
export function createRealBasketSetupApi(api: ApiClient): BasketSetupApi {
  return {
    setupBasket: async (body) =>
      requireData(await api.POST("/api/v1/admin/baskets/setup", { body })),
    previewComposition: async (body) =>
      requireData(await api.POST("/api/v1/admin/baskets/composition/preview", { body })),
    readSkuCodesFile: async (file) =>
      requireData(
        await api.POST("/api/v1/admin/baskets/composition/skus-file", {
          body: { file: "" },
          bodySerializer: formDataSerializer(buildFormData(file)),
        }),
      ),
    getBasketComposition: async (id) =>
      requireData(
        await api.GET("/api/v1/admin/baskets/{id}/composition", { params: { path: { id } } }),
      ),
    putBasketComposition: async (id, body) =>
      requireData(
        await api.PUT("/api/v1/admin/baskets/{id}/composition", {
          params: { path: { id } },
          body,
        }),
      ),
    refreshBasketComposition: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/baskets/{id}/composition/refresh", {
          params: { path: { id } },
        }),
      ),
    listBasketChosenSkus: async (id) =>
      requireData(
        await api.GET("/api/v1/admin/baskets/{id}/composition/skus", {
          params: { path: { id } },
        }),
      ).items,
  };
}

import type { ApiClient } from "@pm/api-client";
import type { AdminApi } from "../admin-api";
import { requireData } from "../client";
import { createRealAssignmentsApi } from "./real-assignments-api";
import { createRealBasketSetupApi } from "./real-basket-setup-api";
import { createRealBasketsApi } from "./real-baskets-api";
import { createRealCatalogApi } from "./real-catalog-api";
import { createRealImportsApi } from "./real-imports-api";
import { createRealSkuPricingApi } from "./real-sku-pricing-api";
import { createRealCompetitorsApi } from "./real-competitors-api";
import { createRealLocationsApi } from "./real-locations-api";
import { createRealMetricsApi } from "./real-metrics-api";
import { createRealReviewApi } from "./real-review-api";
import { createRealExportsApi } from "./real-exports-api";
import {
  createRealDashboardApi,
  createRealOperatorProfileApi,
  createRealPhotosApi,
} from "./real-monitoring-api";
import { createRealNotificationsApi } from "./real-notifications-api";
import { createRealSettingsApi } from "./real-settings-api";
import { createRealIndexesApi } from "./real-indexes-api";
import { createRealWidgetsApi } from "./real-widgets-api";

interface RealApiClients {
  /** Для входа, выхода и `/me`: 401 не сбрасывает сессию. */
  session: ApiClient;
  /** Для остальных запросов: 401 сообщает приложению. */
  api: ApiClient;
}

/** Реальная реализация: сгенерированный клиент (`openapi-fetch`) с типами из `backend/openapi.json`. */
export function createRealAdminApi({ session, api }: RealApiClients): AdminApi {
  return {
    login: async (body) => requireData(await session.POST("/api/v1/admin/auth/login", { body })),
    logout: async () => {
      await session.POST("/api/v1/admin/auth/logout");
    },
    me: async () => requireData(await session.GET("/api/v1/admin/me")),
    listSessions: async () => requireData(await api.GET("/api/v1/admin/me/sessions")).items,
    revokeSession: async (id) => {
      await api.DELETE("/api/v1/admin/me/sessions/{id}", { params: { path: { id } } });
    },
    revokeOtherSessions: async () =>
      requireData(await api.DELETE("/api/v1/admin/me/sessions")).revoked_count,
    listRegions: async () => requireData(await api.GET("/api/v1/admin/regions")).items,
    getRolesMatrix: async () => requireData(await api.GET("/api/v1/admin/roles/matrix")),
    listUsers: async (query) =>
      requireData(await api.GET("/api/v1/admin/users", { params: { query } })),
    createUser: async (body) => requireData(await api.POST("/api/v1/admin/users", { body })),
    updateUser: async (id, body) =>
      requireData(await api.PATCH("/api/v1/admin/users/{id}", { params: { path: { id } }, body })),
    resetUserPassword: async (id, password) => {
      await api.POST("/api/v1/admin/users/{id}/reset-password", {
        params: { path: { id } },
        body: { password },
      });
    },
    listOperators: async (query) =>
      requireData(await api.GET("/api/v1/admin/operators", { params: { query } })),
    getOperator: async (id) =>
      requireData(await api.GET("/api/v1/admin/operators/{id}", { params: { path: { id } } })),
    listOperatorAccessEvents: async (id, query) =>
      requireData(
        await api.GET("/api/v1/admin/operators/{id}/access-events", {
          params: { path: { id }, query },
        }),
      ),
    updateOperator: async (id, body) =>
      requireData(
        await api.PATCH("/api/v1/admin/operators/{id}", { params: { path: { id } }, body }),
      ),
    createOperator: async (body) =>
      requireData(await api.POST("/api/v1/admin/operators", { body })),
    reissueOperatorInvitation: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/operators/{id}/invite", { params: { path: { id } } }),
      ),
    revokeOperatorInvitation: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/operators/{id}/invitation/revoke", {
          params: { path: { id } },
        }),
      ),
    revokeOperatorAccess: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/operators/{id}/revoke", { params: { path: { id } } }),
      ),
    restoreOperatorAccess: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/operators/{id}/restore", { params: { path: { id } } }),
      ),
    ...createRealCatalogApi(api),
    ...createRealLocationsApi(api),
    ...createRealCompetitorsApi(api),
    ...createRealSettingsApi(api),
    ...createRealMetricsApi(api),
    ...createRealBasketsApi(api),
    ...createRealBasketSetupApi(api),
    ...createRealImportsApi(api),
    ...createRealSkuPricingApi(api),
    ...createRealAssignmentsApi(api),
    ...createRealNotificationsApi(api),
    ...createRealReviewApi(api),
    ...createRealExportsApi(api),
    ...createRealDashboardApi(api),
    ...createRealPhotosApi(api),
    ...createRealOperatorProfileApi(api),
    ...createRealIndexesApi(api),
    ...createRealWidgetsApi(api),
  };
}

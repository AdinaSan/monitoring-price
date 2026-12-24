import type { ApiClient } from "@pm/api-client";
import { requireData } from "../client";
import type { DashboardApi } from "../dashboard-api";
import type { OperatorProfileApi } from "../operator-profile-api";
import type { PhotosApi } from "../photos-api";

/** Дашборд поверх сгенерированного клиента. */
export function createRealDashboardApi(api: ApiClient): DashboardApi {
  return {
    getDashboardNow: async (query) =>
      requireData(await api.GET("/api/v1/admin/dashboard/now", { params: { query } })),
    getDashboard: async (query) =>
      requireData(await api.GET("/api/v1/admin/dashboard", { params: { query } })),
    getDashboardMatrix: async (query) =>
      requireData(await api.GET("/api/v1/admin/dashboard/matrix", { params: { query } })),
    getDashboardAttention: async (query) =>
      requireData(await api.GET("/api/v1/admin/dashboard/attention", { params: { query } })),
    getDashboardLive: async (query) =>
      requireData(await api.GET("/api/v1/admin/dashboard/live", { params: { query } })),
    unlockTask: async (taskId) => {
      await api.POST("/api/v1/admin/tasks/{id}/unlock", { params: { path: { id: taskId } } });
    },
  };
}

/** Фото поверх сгенерированного клиента. */
export function createRealPhotosApi(api: ApiClient): PhotosApi {
  return {
    listPhotos: async (query) =>
      requireData(await api.GET("/api/v1/admin/photos", { params: { query } })),
    getPhotoCollage: async (query) =>
      requireData(await api.GET("/api/v1/admin/photos/collage", { params: { query } })),
  };
}

/** Профиль оператора поверх сгенерированного клиента. */
export function createRealOperatorProfileApi(api: ApiClient): OperatorProfileApi {
  return {
    getOperatorMarkets: async (id, query) =>
      requireData(
        await api.GET("/api/v1/admin/operators/{id}/markets", {
          params: { path: { id }, query },
        }),
      ),
    getOperatorStats: async (id, query) =>
      requireData(
        await api.GET("/api/v1/admin/operators/{id}/stats", { params: { path: { id }, query } }),
      ),
    getOperatorCalendar: async (id, month) =>
      requireData(
        await api.GET("/api/v1/admin/operators/{id}/calendar", {
          params: { path: { id }, query: { month } },
        }),
      ),
  };
}

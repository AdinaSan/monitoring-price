import type { DashboardApi } from "./dashboard-api";
import type { ResolveApi } from "./delegate";
import type { OperatorProfileApi } from "./operator-profile-api";
import type { PhotosApi } from "./photos-api";

/** Делегат дашборда. */
export function delegateDashboard(resolve: ResolveApi): DashboardApi {
  return {
    getDashboardNow: async (query) => (await resolve()).getDashboardNow(query),
    getDashboard: async (query) => (await resolve()).getDashboard(query),
    getDashboardMatrix: async (query) => (await resolve()).getDashboardMatrix(query),
    getDashboardAttention: async (query) => (await resolve()).getDashboardAttention(query),
    getDashboardLive: async (query) => (await resolve()).getDashboardLive(query),
    unlockTask: async (taskId) => (await resolve()).unlockTask(taskId),
  };
}

/** Делегат фото. */
export function delegatePhotos(resolve: ResolveApi): PhotosApi {
  return {
    listPhotos: async (query) => (await resolve()).listPhotos(query),
    getPhotoCollage: async (query) => (await resolve()).getPhotoCollage(query),
  };
}

/** Делегат профиля оператора. */
export function delegateOperatorProfile(resolve: ResolveApi): OperatorProfileApi {
  return {
    getOperatorMarkets: async (id, query) => (await resolve()).getOperatorMarkets(id, query),
    getOperatorStats: async (id, query) => (await resolve()).getOperatorStats(id, query),
    getOperatorCalendar: async (id, month) => (await resolve()).getOperatorCalendar(id, month),
  };
}

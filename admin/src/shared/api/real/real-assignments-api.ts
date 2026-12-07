import type { ApiClient } from "@pm/api-client";
import type { AssignmentsApi } from "../assignments-api";
import { requireData } from "../client";

/** Назначения операторов и задания волны поверх сгенерированного клиента. */
export function createRealAssignmentsApi(api: ApiClient): AssignmentsApi {
  return {
    listStoreAssignments: async (query) =>
      requireData(await api.GET("/api/v1/admin/assignments", { params: { query } })),
    putStoreAssignment: async (storeId, body) =>
      requireData(
        await api.PUT("/api/v1/admin/assignments/stores/{storeId}", {
          params: { path: { storeId } },
          body,
        }),
      ),
    deleteStoreAssignment: async (storeId, applyToActiveWaves) =>
      requireData(
        await api.DELETE("/api/v1/admin/assignments/stores/{storeId}", {
          params: {
            path: { storeId },
            query: { apply_to_active_waves: applyToActiveWaves ? "true" : "false" },
          },
        }),
      ),
    listWaveTasks: async (waveId, query) =>
      requireData(
        await api.GET("/api/v1/admin/waves/{id}/tasks", {
          params: { path: { id: waveId }, query },
        }),
      ),
    assignTask: async (taskId, operatorId) =>
      requireData(
        await api.PUT("/api/v1/admin/assignments/tasks/{taskId}", {
          params: { path: { taskId } },
          body: { operator_id: operatorId },
        }),
      ),
    unassignTask: async (taskId) =>
      requireData(
        await api.DELETE("/api/v1/admin/assignments/tasks/{taskId}", {
          params: { path: { taskId } },
        }),
      ),
  };
}

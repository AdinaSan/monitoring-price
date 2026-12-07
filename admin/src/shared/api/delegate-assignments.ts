import type { AssignmentsApi } from "./assignments-api";
import type { ResolveApi } from "./delegate";

/** Делегат назначений операторов и заданий волны. */
export function delegateAssignments(resolve: ResolveApi): AssignmentsApi {
  return {
    listStoreAssignments: async (query) => (await resolve()).listStoreAssignments(query),
    putStoreAssignment: async (storeId, body) =>
      (await resolve()).putStoreAssignment(storeId, body),
    deleteStoreAssignment: async (storeId, apply) =>
      (await resolve()).deleteStoreAssignment(storeId, apply),
    listWaveTasks: async (waveId, query) => (await resolve()).listWaveTasks(waveId, query),
    assignTask: async (taskId, operatorId) => (await resolve()).assignTask(taskId, operatorId),
    unassignTask: async (taskId) => (await resolve()).unassignTask(taskId),
  };
}

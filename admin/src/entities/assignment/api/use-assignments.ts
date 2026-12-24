import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type PutStoreAssignmentRequest,
  type StoreAssignmentChange,
  type TaskAssignment,
  type WaveTask,
  type WaveTasksQuery,
} from "@/shared/api";

/** Сколько назначений и заданий берём одной страницей в листе оператора. */
export const ASSIGNMENTS_PAGE_SIZE = 100;

export const assignmentKeys = {
  all: ["assignments"] as const,
  byOperator: (operatorId: string) => ["assignments", "operator", operatorId] as const,
  activeWaves: () => ["assignments", "active-waves"] as const,
  waveTasks: (waveId: string, query: WaveTasksQuery) =>
    ["assignments", "wave-tasks", waveId, query] as const,
};

/** Постоянные маркеты оператора (`GET /admin/assignments?operator_id=`). */
export function useOperatorStoreAssignments(operatorId: string) {
  return useQuery({
    queryKey: assignmentKeys.byOperator(operatorId),
    queryFn: () =>
      adminApi.listStoreAssignments({ operator_id: operatorId, page_size: ASSIGNMENTS_PAGE_SIZE }),
  });
}

/** Активные волны — для разовых назначений (`GET /admin/waves?status=active`). */
export function useActiveWaves() {
  return useQuery({
    queryKey: assignmentKeys.activeWaves(),
    queryFn: () => adminApi.listWaves({ status: "active", page_size: ASSIGNMENTS_PAGE_SIZE }),
  });
}

/** Задания волны с фильтрами (`GET /admin/waves/{id}/tasks`). */
export function useWaveTasks(waveId: string, query: WaveTasksQuery) {
  return useQuery({
    queryKey: assignmentKeys.waveTasks(waveId, query),
    queryFn: () => adminApi.listWaveTasks(waveId, { ...query, page_size: ASSIGNMENTS_PAGE_SIZE }),
  });
}

/** Какие свободные маркеты можно отдать оператору: начатые — после ушедшего в архив, цены сохранены. */
const ASSIGNABLE_STATUSES: readonly WaveTask["status"][] = ["not_started", "in_progress", "rework"];

/** Свободные не собранные задания волны в регионах оператора: по запросу на регион. */
export function useFreeWaveTasks(waveId: string, regionIds: readonly string[]) {
  return useQueries({
    queries: regionIds.map((regionId) => {
      const query = { region_id: regionId, unassigned: "true" } as const;
      return {
        queryKey: assignmentKeys.waveTasks(waveId, query),
        queryFn: () =>
          adminApi.listWaveTasks(waveId, { ...query, page_size: ASSIGNMENTS_PAGE_SIZE }),
      };
    }),
    combine: (results) => ({
      items: results
        .flatMap((result) => result.data?.items ?? [])
        .filter((task) => ASSIGNABLE_STATUSES.includes(task.status)),
      isLoaded: results.every((result) => result.isSuccess),
    }),
  });
}

function useRefreshAssignments() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: assignmentKeys.all });
}

export function usePutStoreAssignment() {
  const refresh = useRefreshAssignments();
  return useMutation<
    StoreAssignmentChange,
    Error,
    { storeId: string; body: PutStoreAssignmentRequest }
  >({
    mutationFn: ({ storeId, body }) => adminApi.putStoreAssignment(storeId, body),
    onSuccess: refresh,
  });
}

export function useDeleteStoreAssignment() {
  const refresh = useRefreshAssignments();
  return useMutation<
    StoreAssignmentChange,
    Error,
    { storeId: string; applyToActiveWaves: boolean }
  >({
    mutationFn: ({ storeId, applyToActiveWaves }) =>
      adminApi.deleteStoreAssignment(storeId, applyToActiveWaves),
    onSuccess: refresh,
  });
}

export function useAssignTask() {
  const refresh = useRefreshAssignments();
  return useMutation<TaskAssignment, Error, { taskId: string; operatorId: string }>({
    mutationFn: ({ taskId, operatorId }) => adminApi.assignTask(taskId, operatorId),
    onSuccess: refresh,
  });
}

export function useUnassignTask() {
  const refresh = useRefreshAssignments();
  return useMutation<TaskAssignment, Error, string>({
    mutationFn: (taskId) => adminApi.unassignTask(taskId),
    onSuccess: refresh,
  });
}

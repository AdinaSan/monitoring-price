import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  adminApi,
  type PutStoreAssignmentRequest,
  type StoreAssignmentChange,
  type TaskAssignment,
  type Wave,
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

/** Идущие сборы — для разовых назначений (`GET /admin/waves?status=active`). */
export function useActiveWaves() {
  return useQuery({
    queryKey: assignmentKeys.activeWaves(),
    queryFn: () => adminApi.listWaves({ status: "active", page_size: ASSIGNMENTS_PAGE_SIZE }),
  });
}

/** Задание вместе со сбором, в котором оно стоит: в профиле оператора сборы идут одним списком. */
export interface CollectionTask {
  wave: Wave;
  task: WaveTask;
}

function tasksOf(
  waves: readonly Wave[],
  queries: readonly WaveTasksQuery[],
  keep: (task: WaveTask) => boolean,
) {
  const pairs = waves.flatMap((wave) => queries.map((query) => ({ wave, query })));
  return {
    queries: pairs.map(({ wave, query }) => ({
      queryKey: assignmentKeys.waveTasks(wave.id, query),
      queryFn: () =>
        adminApi.listWaveTasks(wave.id, { ...query, page_size: ASSIGNMENTS_PAGE_SIZE }),
    })),
    combine: (results: readonly UseQueryResult<{ items: WaveTask[] }>[]) => ({
      items: results.flatMap((result, index): CollectionTask[] => {
        const wave = pairs[index]?.wave;
        if (wave === undefined || result.data === undefined) return [];
        return result.data.items.filter(keep).map((task) => ({ wave, task }));
      }),
      isLoaded: results.every((result) => result.isSuccess),
      error: results.find((result) => result.error !== null)?.error ?? null,
      refetch: () => {
        for (const result of results) void result.refetch();
      },
    }),
  };
}

/** Маркеты оператора во всех идущих сборах (`GET /admin/waves/{id}/tasks?operator_id=`): запрос на сбор. */
export function useOperatorCollectionTasks(waves: readonly Wave[], operatorId: string) {
  return useQueries(tasksOf(waves, [{ operator_id: operatorId }], () => true));
}

/** Какие свободные маркеты можно отдать оператору: начатые — после ушедшего в архив, цены сохранены. */
const ASSIGNABLE_STATUSES: readonly WaveTask["status"][] = ["not_started", "in_progress", "rework"];

/** Свободные не собранные маркеты идущих сборов в регионах оператора: запрос на сбор и регион. */
export function useFreeCollectionTasks(waves: readonly Wave[], regionIds: readonly string[]) {
  return useQueries(
    tasksOf(
      waves,
      regionIds.map((regionId) => ({ region_id: regionId, unassigned: "true" as const })),
      (task) => ASSIGNABLE_STATUSES.includes(task.status),
    ),
  );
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

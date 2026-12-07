import type {
  AssignmentsQuery,
  PutStoreAssignmentRequest,
  StoreAssignmentChange,
  StoreAssignmentPage,
  TaskAssignment,
  WaveTaskPage,
  WaveTasksQuery,
} from "./types-assignments";

/**
 * Назначения операторов (`Admin · Assignments`, Q-06): постоянное «маркет → оператор» применяется
 * к каждой новой волне; разовое — к заданию одной волны и перекрывает постоянное. Чтение —
 * `operators.view`, запись — `operators.manage`; всё в зоне регионов пользователя.
 */
export interface AssignmentsApi {
  /** `GET /admin/assignments`: постоянные назначения (фильтры: оператор, регион, сеть). */
  listStoreAssignments: (query: AssignmentsQuery) => Promise<StoreAssignmentPage>;
  /** `PUT /admin/assignments/stores/{storeId}`: закрепить маркет; `apply_to_active_waves` — переназначить «Не начатые» задания активных волн. */
  putStoreAssignment: (
    storeId: string,
    body: PutStoreAssignmentRequest,
  ) => Promise<StoreAssignmentChange>;
  /** `DELETE /admin/assignments/stores/{storeId}`: снять постоянное назначение. */
  deleteStoreAssignment: (
    storeId: string,
    applyToActiveWaves: boolean,
  ) => Promise<StoreAssignmentChange>;
  /** `GET /admin/waves/{id}/tasks`: задания волны (фильтры: оператор, регион, статус, без назначения). */
  listWaveTasks: (waveId: string, query: WaveTasksQuery) => Promise<WaveTaskPage>;
  /** `PUT /admin/assignments/tasks/{taskId}`: разовое назначение (волна активна, маркет «Не начат»). */
  assignTask: (taskId: string, operatorId: string) => Promise<TaskAssignment>;
  /** `DELETE /admin/assignments/tasks/{taskId}`: снять разовое назначение. */
  unassignTask: (taskId: string) => Promise<TaskAssignment>;
}

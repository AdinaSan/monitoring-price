import type { components, operations } from "@pm/api-client";

type Schemas = components["schemas"];

// ── Назначения операторов на маркеты (Q-06: постоянные и разовые) ──
export type StoreAssignment = Schemas["StoreAssignment"];
export type StoreAssignmentPage = Schemas["StoreAssignmentPage"];
export type StoreAssignmentChange = Schemas["StoreAssignmentChange"];
export type PutStoreAssignmentRequest = Schemas["PutStoreAssignmentRequest"];
export type TaskAssignment = Schemas["TaskAssignment"];
export type AssignmentsQuery = NonNullable<operations["assignmentsList"]["parameters"]["query"]>;

// ── Задания волны ──
export type WaveTask = Schemas["WaveTask"];
export type WaveTaskPage = Schemas["WaveTaskPage"];
export type WaveTasksQuery = NonNullable<operations["wavesTasks"]["parameters"]["query"]>;

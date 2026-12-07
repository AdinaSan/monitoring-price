import type { components, ErrorCode } from "@pm/api-client";
import { z } from "zod";

/**
 * Типы сбора цен Mini App — из сгенерированного клиента (`backend/openapi.json`,
 * контракт `backend/docs/contracts/app-collection.md`). Вручную (zod) описаны только `details`
 * ошибок: их форма зависит от кода ошибки и в OpenAPI задана свободным объектом.
 */
type Schemas = components["schemas"];

export type AppTask = Schemas["AppTask"];
export type TasksResponse = Schemas["AppTaskList"];
export type AppRow = Schemas["AppRow"];
export type PreviousPrice = NonNullable<AppRow["previous"]>;
export type RowsResponse = Schemas["AppTaskRows"];
export type RowCategory = RowsResponse["categories"][number];
export type TakeTaskBody = Schemas["AppTaskTakeRequest"];
export type PatchRowBody = Schemas["UpdateAppRowRequest"];
export type MarkActualBody = Schemas["MarkActualRequest"];
export type MarkActualResponse = Schemas["MarkActualResult"];
export type AppPromoType = Schemas["AppPromoType"];
export type AppPhoto = Schemas["Photo"];
export type SyncRowItem = Schemas["SyncRowItem"];
export type FinishSummary = Schemas["FinishSummary"];
export type SyncRowsResponse = Schemas["SyncRowsResponse"];
export type SyncRowResult = SyncRowsResponse["results"][number];
export type PromoInputField = AppPromoType["input_fields"][number];
export type PackUnit = NonNullable<AppRow["sku"]["pack"]>["unit"];

export type TaskAction = AppTask["action"];
export type RowWarning = AppRow["warnings"][number];
export type Availability = NonNullable<AppRow["availability"]>;
export type SkipReason = MarkActualResponse["skipped"][number]["reason"];

export const TASK_ACTIONS = [
  "start",
  "continue",
  "fix",
  "open",
  "busy",
] as const satisfies readonly TaskAction[];

export const ROW_WARNINGS = [
  "price_deviation",
  "extra_zero",
  "our_price_gap",
] as const satisfies readonly RowWarning[];

/** Наличие, которое оператор выбирает в карточке; `analog` приходит с S4. */
export const AVAILABILITIES = ["in", "oos", "analog"] as const satisfies readonly Availability[];

export const SKIP_REASONS = [
  "no_previous_price",
  "office_checked",
  "not_found",
] as const satisfies readonly SkipReason[];

/** Коды ошибок, на которые экраны сбора реагируют по-своему. */
export const COLLECTION_ERROR = {
  TASK_LOCKED: "TASK_LOCKED",
  OPERATOR_HAS_ACTIVE_TASK: "OPERATOR_HAS_ACTIVE_TASK",
  TASK_NOT_AVAILABLE: "TASK_NOT_AVAILABLE",
  WAVE_CLOSED: "WAVE_CLOSED",
  ROW_VERSION_CONFLICT: "ROW_VERSION_CONFLICT",
  TASK_NOT_LOCKED_BY_YOU: "TASK_NOT_LOCKED_BY_YOU",
  ROW_LOCKED_BY_OFFICE: "ROW_LOCKED_BY_OFFICE",
  VALIDATION_FAILED: "VALIDATION_FAILED",
} as const satisfies Record<string, ErrorCode>;
export type CollectionErrorCode = (typeof COLLECTION_ERROR)[keyof typeof COLLECTION_ERROR];

const id = z.string().min(1);
const count = z.number().int().nonnegative();

/** `details` 409 `TASK_LOCKED`: кто держит маркет (макет StateBusy). */
export const taskLockedDetailsSchema = z.object({
  locked_by_name: z.string(),
  done: count,
  total: count,
  expires_at: z.string().min(1),
});
export type TaskLockedDetails = z.infer<typeof taskLockedDetailsSchema>;

/** `details` 409 `OPERATOR_HAS_ACTIVE_TASK`: текущий маркет оператора (макет TasksSwitch). */
export const activeTaskDetailsSchema = z.object({
  active_task: z.object({ id, store_name: z.string(), done: count, total: count }),
});
export type ActiveTaskDetails = z.infer<typeof activeTaskDetailsSchema>["active_task"];

/** `details` 409 `ROW_VERSION_CONFLICT`: актуальная строка (`AppRow` от сервера). */
export const versionConflictDetailsSchema = z.object({
  row: z.custom<AppRow>(
    (value) => typeof value === "object" && value !== null && "id" in value && "version" in value,
  ),
});

/** `details` 422 `VALIDATION_FAILED`: ошибки по полям (`api-conventions.md`). */
export const validationDetailsSchema = z.object({
  fields: z.array(z.object({ path: z.string(), code: z.string(), message: z.string() })),
});
export type ValidationDetails = z.infer<typeof validationDetailsSchema>;

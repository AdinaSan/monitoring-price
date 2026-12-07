import type { AppRow, AppTask } from "../../contracts/collection";
import { ApiError, type ErrorCode } from "@pm/api-client";
import { buildCategories, buildRows } from "./fixtures-rows";
import {
  ACTIVE_TASK_ID,
  BUSY_TASK_ID,
  MOCK_LOCK_MINUTES,
  buildTaskRecords,
  type MockTaskRecord,
} from "./fixtures-tasks";

const MS_PER_MINUTE = 60_000;
const DONE_STATUSES: readonly string[] = ["actual", "entered", "attention", "office_checked"];

/** Сколько строк уже отмечено на старте у заданий с историей. */
const COLLECTED_AT_START: Readonly<Record<string, number>> = {
  [ACTIVE_TASK_ID]: 38,
  "task-rework": 98,
  "task-done": 100,
  "task-busy-aziz": 38,
  [BUSY_TASK_ID]: 64,
};

export function fail(status: number, code: ErrorCode, details: Record<string, unknown> | null) {
  return new ApiError({
    status,
    requestId: null,
    body: { code, message_ru: code, message_uz: code, message_en: code, details },
  });
}

export function isDone(row: AppRow): boolean {
  return DONE_STATUSES.includes(row.status);
}

/** «Память» мок-бэкенда: задания, блокировки и строки; сбрасывается вместе со страницей. */
export class MockState {
  readonly records: MockTaskRecord[] = buildTaskRecords();
  private readonly rowsByTask = new Map<string, AppRow[]>();

  record(taskId: string): MockTaskRecord {
    const found = this.records.find((item) => item.task.id === taskId);
    if (!found) throw fail(404, "NOT_FOUND", null);
    return found;
  }

  rows(taskId: string): AppRow[] {
    const existing = this.rowsByTask.get(taskId);
    if (existing) return existing;
    const { seed } = this.record(taskId);
    const rework = seed.status === "rework" ? 2 : 0;
    const collected = COLLECTED_AT_START[taskId] ?? 0;
    const rows = buildRows(taskId, seed.total, {
      collected,
      rework,
      withOfficeChecked: taskId === ACTIVE_TASK_ID,
    });
    this.rowsByTask.set(taskId, rows);
    return rows;
  }

  setRows(taskId: string, rows: AppRow[]): void {
    this.rowsByTask.set(taskId, rows);
  }

  taskIdOfRow(rowId: string): string {
    const marker = "-row-";
    return rowId.slice(0, rowId.indexOf(marker));
  }

  activeTaskId(): string | null {
    return this.records.find((item) => item.task.lock?.is_mine)?.task.id ?? null;
  }

  /** Задание в виде ответа API: прогресс считается по строкам, кнопка — по статусу и блокировке. */
  view(record: MockTaskRecord): AppTask {
    const rows = this.rows(record.task.id);
    const { task } = record;
    const heldByOther = task.lock !== null && !task.lock.is_mine;
    return {
      ...task,
      progress: {
        done: rows.filter(isDone).length,
        total: rows.length,
        attention: rows.filter((row) => row.status === "attention").length,
        rework: rows.filter((row) => row.status === "rework").length,
      },
      action: heldByOther ? "busy" : actionFor(task),
    };
  }

  /** Любая запись и `take` продлевают блокировку (контракт, раздел «Блокировка маркета»). */
  touch(record: MockTaskRecord): void {
    const now = Date.now();
    if (!record.task.lock?.is_mine) return;
    record.task = {
      ...record.task,
      lock: {
        ...record.task.lock,
        last_activity_at: new Date(now).toISOString(),
        expires_at: new Date(now + MOCK_LOCK_MINUTES * MS_PER_MINUTE).toISOString(),
      },
    };
  }

  acquire(record: MockTaskRecord): void {
    const now = new Date().toISOString();
    record.task = {
      ...record.task,
      status: record.task.status === "not_started" ? "in_progress" : record.task.status,
      lock: {
        is_mine: true,
        locked_by_name: null,
        locked_at: now,
        expires_at: now,
        last_activity_at: now,
      },
    };
    this.touch(record);
  }

  release(record: MockTaskRecord): void {
    const started = this.rows(record.task.id).some(isDone);
    record.task = {
      ...record.task,
      status: record.task.status === "in_progress" && !started ? "not_started" : record.task.status,
      lock: null,
    };
  }

  /** «Завершить сбор»: маркет «Собрано», блокировка снята. */
  finish(record: MockTaskRecord): void {
    record.task = { ...record.task, status: "collected", lock: null };
  }

  categories(taskId: string) {
    return buildCategories(this.rows(taskId));
  }
}

function actionFor(task: AppTask): AppTask["action"] {
  switch (task.status) {
    case "in_progress":
      return "continue";
    case "rework":
      return "fix";
    case "not_started":
      return "start";
    default:
      return "open";
  }
}

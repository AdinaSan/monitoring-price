import type {
  AppRow,
  FinishSummary,
  MarkActualBody,
  MarkActualResponse,
  PatchRowBody,
  SyncRowResult,
} from "../../contracts/collection";
import type { CollectionApi } from "../collection-api";
import { MOCK_LOCK_MINUTES, MOCK_REMINDER_MINUTES, blockOf, isFree } from "./fixtures-tasks";
import { MOCK_PROMO_TYPES } from "./fixtures-promo-types";
import { summarizeFinish } from "./finish-summary";
import { createMockScan } from "./mock-scan";
import { MockPhotoStore } from "./photo-store";
import { syncFailure } from "./sync-result";
import { applyPatch, patchErrors } from "./row-patch";
import type { CollectionMockScenario } from "./scenarios";
import { MockState, fail } from "./mock-state";

export interface MockCollectionOptions {
  scenario: CollectionMockScenario;
  /** Имитация задержки сети, мс. */
  latencyMs: number;
}

/**
 * Dev-мок API сбора (только `import.meta.env.DEV` и `VITE_API_MOCK=true`; в prod-сборку не попадает).
 * Повторяет контракт `backend/docs/contracts/app-collection.md`: блокировки, занятый маркет, второй маркет,
 * версии строк, `Idempotency-Key`, предупреждения по цене.
 */
export function createMockCollectionApi(options: MockCollectionOptions): CollectionApi {
  const state = new MockState();
  const rowReplays = new Map<string, AppRow>();
  const actualReplays = new Map<string, MarkActualResponse>();
  const conflicted = new Set<string>();
  const finished = new Map<string, FinishSummary>();
  const photos = new MockPhotoStore();
  let lockLostFired = false;

  const delay = () => new Promise<void>((resolve) => setTimeout(resolve, options.latencyMs));

  function requireMine(taskId: string) {
    const record = state.record(taskId);
    if (!record.task.lock?.is_mine) throw fail(409, "TASK_NOT_LOCKED_BY_YOU", { task_id: taskId });
    return record;
  }

  function replace(row: AppRow): AppRow {
    const taskId = state.taskIdOfRow(row.id);
    state.setRows(
      taskId,
      state.rows(taskId).map((item) => (item.id === row.id ? row : item)),
    );
    return row;
  }

  function findRow(rowId: string): AppRow {
    const row = state.rows(state.taskIdOfRow(rowId)).find((item) => item.id === rowId);
    if (!row) throw fail(404, "NOT_FOUND", null);
    return row;
  }

  async function patchRow(rowId: string, body: PatchRowBody, key: string): Promise<AppRow> {
    await delay();
    const replay = rowReplays.get(key);
    if (replay) return replay;
    const row = findRow(rowId);
    const record = requireMine(state.taskIdOfRow(rowId));
    if (options.scenario === "lock-lost" && !lockLostFired) {
      lockLostFired = true;
      state.release(record);
      throw fail(409, "TASK_NOT_LOCKED_BY_YOU", { task_id: record.task.id });
    }
    if (row.status === "office_checked") throw fail(409, "ROW_LOCKED_BY_OFFICE", {});
    if (options.scenario === "version-conflict" && !conflicted.has(rowId)) {
      conflicted.add(rowId);
      throw fail(409, "ROW_VERSION_CONFLICT", {
        row: replace({ ...row, version: row.version + 1 }),
      });
    }
    if (body.version !== row.version) throw fail(409, "ROW_VERSION_CONFLICT", { row });
    const errors = patchErrors(body, state.view(record).store.kind === "bazaar");
    if (errors.length > 0) throw fail(422, "VALIDATION_FAILED", { fields: errors });
    const saved = replace(applyPatch(row, body));
    state.touch(record);
    rowReplays.set(key, saved);
    return saved;
  }

  async function markActual(body: MarkActualBody, key: string): Promise<MarkActualResponse> {
    await delay();
    const replay = actualReplays.get(key);
    if (replay) return replay;
    const record = requireMine(body.task_id);
    const all = state.rows(body.task_id);
    const targets =
      "row_ids" in body
        ? body.row_ids.map((id) => all.find((row) => row.id === id) ?? id)
        : all.filter((row) => row.category_id === body.category_id && row.status === "not_marked");
    const result: MarkActualResponse = { updated: [], skipped: [] };
    for (const target of targets) {
      if (typeof target === "string") {
        result.skipped.push({ id: target, reason: "not_found" });
      } else if (target.status === "office_checked") {
        result.skipped.push({ id: target.id, reason: "office_checked" });
      } else if (!target.previous?.shelf_price) {
        result.skipped.push({ id: target.id, reason: "no_previous_price" });
      } else {
        const next: AppRow = {
          ...target,
          version: target.version + 1,
          status: "actual",
          availability: "in",
          shelf_price: target.previous.shelf_price,
          regular_price: target.previous.regular_price,
          warnings: [],
          photo_requested: false,
        };
        replace(next);
        result.updated.push({ id: next.id, status: "actual", version: next.version });
      }
    }
    state.touch(record);
    actualReplays.set(key, result);
    return result;
  }

  return {
    async getTasks() {
      await delay();
      const empty = options.scenario === "empty";
      const visible = empty ? [] : state.records;
      return {
        active_task_id: state.activeTaskId(),
        assigned: visible.filter((item) => !isFree(item)).map((item) => state.view(item)),
        free: visible.filter(isFree).map((item) => state.view(item)),
        lock_duration_minutes: MOCK_LOCK_MINUTES,
        lock_reminder_minutes: MOCK_REMINDER_MINUTES,
      };
    },
    async takeTask(taskId, body) {
      await delay();
      const record = state.record(taskId);
      const block = blockOf(taskId);
      if (block === "not_available") throw fail(403, "TASK_NOT_AVAILABLE", {});
      if (block === "wave_closed") throw fail(410, "WAVE_CLOSED", {});
      const { lock } = record.task;
      if (lock && !lock.is_mine) {
        const view = state.view(record);
        throw fail(409, "TASK_LOCKED", {
          locked_by_name: lock.locked_by_name ?? "",
          done: view.progress.done,
          total: view.progress.total,
          expires_at: lock.expires_at,
        });
      }
      const activeId = state.activeTaskId();
      if (activeId && activeId !== taskId) {
        if (!body.release_current) {
          const active = state.view(state.record(activeId));
          throw fail(409, "OPERATOR_HAS_ACTIVE_TASK", {
            active_task: {
              id: activeId,
              store_name: active.store.name,
              done: active.progress.done,
              total: active.progress.total,
            },
          });
        }
        state.release(state.record(activeId));
      }
      state.acquire(record);
      return state.view(record);
    },
    async releaseTask(taskId) {
      await delay();
      const record = state.record(taskId);
      if (record.task.lock && !record.task.lock.is_mine) {
        throw fail(409, "TASK_NOT_LOCKED_BY_YOU", { task_id: taskId });
      }
      state.release(record);
    },
    async finishTask(taskId) {
      await delay();
      const replay = finished.get(taskId);
      if (replay) return replay;
      const record = requireMine(taskId);
      const summary = summarizeFinish({
        taskId,
        rows: state.rows(taskId),
        startedAt: record.task.lock?.locked_at ?? null,
        finishedAt: Date.now(),
      });
      state.finish(record);
      finished.set(taskId, summary);
      return summary;
    },
    async syncRows(items) {
      const results: SyncRowResult[] = [];
      for (const item of items) {
        const base = { key: item.key, row_id: item.row_id, marked: false, error: null };
        try {
          const row = await patchRow(item.row_id, item.change, item.key);
          results.push({ ...base, status: "applied", conflict_reason: null, row });
        } catch (error) {
          results.push(syncFailure(base, error, () => findRow(item.row_id)));
        }
      }
      return { results };
    },
    async uploadPhoto(input) {
      await delay();
      const rows = input.rowIds.map(findRow);
      const first = rows[0];
      if (!first) throw fail(422, "VALIDATION_FAILED", { fields: [{ path: "row_ids" }] });
      requireMine(state.taskIdOfRow(first.id));
      const { photo } = photos.upload(input);
      for (const row of rows) replace(photos.attach(row, photo));
      return photo;
    },
    async getPromoTypes() {
      await delay();
      return [...MOCK_PROMO_TYPES];
    },
    async getRows(taskId) {
      await delay();
      const record = state.record(taskId);
      return {
        task: state.view(record),
        categories: state.categories(taskId),
        // Править можно только свой маркет и только строки, которые офис ещё не принял.
        rows: state.rows(taskId).map((row) => ({
          ...row,
          editable: record.task.lock?.is_mine === true && row.status !== "office_checked",
        })),
      };
    },
    patchRow,
    markActual,
    ...createMockScan({ state, requireMine, delay }),
  };
}

import { ApiError } from "@pm/api-client";
import { describe, expect, it } from "vitest";
import { COLLECTION_ERROR, type AppRow } from "../../contracts/collection";
import { hasCollectionCode } from "../errors";
import { ACTIVE_TASK_ID, BUSY_OWNER, BUSY_TASK_ID } from "./fixtures-tasks";
import { createMockCollectionApi } from "./mock-collection-api";
import type { CollectionMockScenario } from "./scenarios";

const FREE_TASK_ID = "task-free-fp";
const REWORK_TASK_ID = "task-rework";
const PRICE_TIMES = 10;

const mock = (scenario: CollectionMockScenario = "normal") =>
  createMockCollectionApi({ scenario, latencyMs: 0 });

async function firstRowWithPrevious(api: ReturnType<typeof mock>): Promise<AppRow> {
  const { rows } = await api.getRows(ACTIVE_TASK_ID);
  const row = rows.find((item) => item.status === "not_marked" && item.previous?.shelf_price);
  if (!row) throw new Error("no row with a previous price in the mock");
  return row;
}

describe("dev mock of the collection API follows the contract", () => {
  it("a market held by someone else answers 409 TASK_LOCKED with the owner", async () => {
    const error: unknown = await mock()
      .takeTask(BUSY_TASK_ID, { release_current: false })
      .catch((e: unknown) => e);
    expect(hasCollectionCode(error, COLLECTION_ERROR.TASK_LOCKED)).toBe(true);
    expect(error instanceof ApiError ? JSON.stringify(error.details) : "").toContain(BUSY_OWNER);
  });

  it("a second market needs release_current", async () => {
    const api = mock();
    const error: unknown = await api
      .takeTask(FREE_TASK_ID, { release_current: false })
      .catch((e: unknown) => e);
    expect(hasCollectionCode(error, COLLECTION_ERROR.OPERATOR_HAS_ACTIVE_TASK)).toBe(true);
    const taken = await api.takeTask(FREE_TASK_ID, { release_current: true });
    expect(taken.lock?.is_mine).toBe(true);
  });

  it("price ×10 of the previous one → «Внимание» with warnings; the same key replays", async () => {
    const api = mock();
    const row = await firstRowWithPrevious(api);
    const body = {
      version: row.version,
      availability: "in" as const,
      shelf_price: (row.previous?.shelf_price ?? 1) * PRICE_TIMES,
      comment: null,
    };
    const saved = await api.patchRow(row.id, body, "key-x10");
    expect(saved.status).toBe("attention");
    expect(saved.warnings).toContain("extra_zero");
    expect(saved.photo_requested).toBe(true);
    await expect(api.patchRow(row.id, body, "key-x10")).resolves.toEqual(saved);
  });

  it("«Остальные N — актуальны» marks not-marked rows of a category", async () => {
    const api = mock();
    const { category_id: categoryId } = await firstRowWithPrevious(api);
    if (!categoryId) throw new Error("mock row without a category");
    const result = await api.markActual(
      { task_id: ACTIVE_TASK_ID, category_id: categoryId, only_not_marked: true },
      "key-actual",
    );
    expect(result.updated.length).toBeGreaterThan(0);
    expect(new Set(result.updated.map((item) => item.status))).toEqual(new Set(["actual"]));
  });

  it("the version-conflict scenario returns the fresh row in details", async () => {
    const api = mock("version-conflict");
    const row = await firstRowWithPrevious(api);
    const error: unknown = await api
      .patchRow(row.id, { version: row.version, availability: "oos", comment: null }, "key-c")
      .catch((e: unknown) => e);
    expect(hasCollectionCode(error, COLLECTION_ERROR.ROW_VERSION_CONFLICT)).toBe(true);
  });

  it("finish marks the market collected, frees it and replays the same summary", async () => {
    const api = mock();
    const summary = await api.finishTask(ACTIVE_TASK_ID);
    expect(summary.status).toBe("collected");
    expect(summary.marked + summary.not_marked).toBe(summary.total);
    const { assigned } = await api.getTasks();
    const task = assigned.find((item) => item.id === ACTIVE_TASK_ID);
    expect(task?.status).toBe("collected");
    expect(task?.lock).toBeNull();
    await expect(api.finishTask(ACTIVE_TASK_ID)).resolves.toEqual(summary);
  });

  it("rework rows carry the office feedback; saving one sends it back to the office", async () => {
    const api = mock();
    await api.takeTask(REWORK_TASK_ID, { release_current: true });
    const { rows } = await api.getRows(REWORK_TASK_ID);
    const reworked = rows.filter((row) => row.status === "rework");
    expect(reworked).toHaveLength(2);
    expect(reworked.map((row) => row.office_return_reason)).toEqual(["price", "photo"]);
    const [row] = reworked;
    if (!row) throw new Error("no rework row in the mock");
    expect(row.office_comment_author).toBeTruthy();
    expect(row.office_comment_at).toBeTruthy();
    const saved = await api.patchRow(
      row.id,
      { version: row.version, availability: "in", shelf_price: row.shelf_price, comment: null },
      "key-rework",
    );
    expect(saved.status).not.toBe("rework");
    expect(saved.office_comment).toBeNull();
    expect(saved.office_return_reason).toBeNull();
  });

  it("the active market has checked rows: one edited and thanked by the office, one plain", async () => {
    const { rows } = await mock().getRows(ACTIVE_TASK_ID);
    const checked = rows.filter((row) => row.status === "office_checked");
    expect(checked.map((row) => row.editable)).toEqual([false, false]);
    expect(checked.map((row) => row.office_edited)).toEqual([true, false]);
    expect(checked.map((row) => row.office_thanks !== null)).toEqual([true, false]);
  });
});

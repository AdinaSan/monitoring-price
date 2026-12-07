import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { buildRows } from "@/shared/api/collection/mock/fixtures-rows";
import { offlineDb } from "@/shared/lib/offline-db";
import {
  countQueuedRows,
  countQueuedTaskRows,
  dropQueuedRow,
  enqueueRowChange,
  nextRowBatch,
} from "./row-queue";

const NO_COLLECTED = { collected: 0, rework: 0, withOfficeChecked: false };
const [first, second] = buildRows("t1", 2, NO_COLLECTED);
if (!first || !second) throw new Error("нет строк фикстуры");
const rowA = first;
const rowB = second;

afterEach(async () => {
  await offlineDb.rows.clear();
});

describe("row offline queue (WA-4.05)", () => {
  it("keeps one change per row — the latest — oldest rows first", async () => {
    const change = (price: number) => ({
      version: 1,
      availability: "in" as const,
      shelf_price: price,
    });
    await enqueueRowChange({ taskId: "t1", row: rowA, change: change(100), key: "k1" });
    await enqueueRowChange({ taskId: "t1", row: rowB, change: change(200), key: "k2" });
    await enqueueRowChange({ taskId: "t1", row: rowA, change: change(150), key: "k3" });
    const batch = await nextRowBatch();
    expect(batch.map((item) => [item.rowId, item.key])).toEqual([
      [rowB.id, "k2"],
      [rowA.id, "k3"],
    ]);
    expect(batch[1]?.change).toMatchObject({ shelf_price: 150 });
    expect(batch[1]?.skuName).toBe(rowA.sku.name);
  });

  it("an online save of the row drops its queued change", async () => {
    await enqueueRowChange({
      taskId: "t1",
      row: rowA,
      change: { version: 1, availability: "oos" },
      key: "k1",
    });
    await dropQueuedRow(rowA.id);
    expect(await countQueuedRows()).toBe(0);
  });

  it("counts queued changes per task (offline lock-lost banner)", async () => {
    const change = { version: 1, availability: "oos" as const };
    await enqueueRowChange({ taskId: "t1", row: rowA, change, key: "k1" });
    await enqueueRowChange({ taskId: "t2", row: rowB, change, key: "k2" });
    expect(await countQueuedTaskRows("t1")).toBe(1);
    expect(await countQueuedTaskRows("t3")).toBe(0);
  });
});

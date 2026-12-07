import { describe, expect, it } from "vitest";
import { ACTIVE_TASK_ID, buildTaskRecords } from "@/shared/api/collection/mock/fixtures-tasks";
import type { AppTask } from "@/shared/api/contracts/collection";
import { isLockLost } from "./lock-lost";

const active = buildTaskRecords().find((record) => record.task.id === ACTIVE_TASK_ID)?.task;
if (!active?.lock) throw new Error("нет активного задания фикстуры");
const mine: AppTask = { ...active, action: "continue" };
const lost: AppTask = { ...mine, lock: { ...active.lock, is_mine: false } };

describe("isLockLost (WA-4.06)", () => {
  it("trusts the server while online: an expired ring only triggers a refetch", () => {
    expect(isLockLost(mine, true, true)).toBe(false);
    expect(isLockLost(lost, false, true)).toBe(true);
  });

  it("offline, an expired ring means the lock is gone", () => {
    expect(isLockLost(mine, true, false)).toBe(true);
    expect(isLockLost(mine, false, false)).toBe(false);
  });

  it("no task yet — nothing to guard", () => {
    expect(isLockLost(undefined, true, false)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { parseAppEvent } from "./events";

describe("parseAppEvent", () => {
  it("accepts known events with task_id and rejects the rest", () => {
    expect(parseAppEvent("task.released", '{"task_id":"t1","reason":"expired"}')).toEqual({
      name: "task.released",
      taskId: "t1",
    });
    expect(parseAppEvent("unknown", '{"task_id":"t1"}')).toBeNull();
    expect(parseAppEvent("row.changed", "not json")).toBeNull();
    expect(parseAppEvent("row.changed", '{"row_id":"r"}')).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { taskIdFromStartParam } from "./start-param";

const ID = "0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01";

describe("taskIdFromStartParam", () => {
  it("reads the task id from the bot button", () => {
    expect(taskIdFromStartParam(`task_${ID}`)).toBe(ID);
  });

  it("ignores missing, foreign and malformed parameters", () => {
    expect(taskIdFromStartParam(undefined)).toBeNull();
    expect(taskIdFromStartParam("promo_1")).toBeNull();
    expect(taskIdFromStartParam("task_../../admin")).toBeNull();
  });
});

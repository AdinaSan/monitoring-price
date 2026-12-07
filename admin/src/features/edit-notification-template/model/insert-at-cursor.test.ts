import { describe, expect, it } from "vitest";
import { insertAt, placeholderOf } from "./insert-at-cursor";

describe("insertAt", () => {
  it("вставляет на место курсора и сдвигает его за вставку", () => {
    expect(insertAt("AB", 1, 1, placeholderOf("store"))).toEqual({
      value: "A{{store}}B",
      caret: 10,
    });
  });

  it("заменяет выделение", () => {
    expect(insertAt("Привет, мир", 8, 11, "{{store}}").value).toBe("Привет, {{store}}");
  });

  it("границы вне текста приводятся к его длине", () => {
    expect(insertAt("AB", 99, 120, "!").value).toBe("AB!");
    expect(insertAt("AB", -5, -1, "!").value).toBe("!AB");
  });
});

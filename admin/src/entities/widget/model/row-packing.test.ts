import { describe, expect, it } from "vitest";
import type { WidgetSize } from "@/shared/api";
import { packRows, ROW_COLUMNS, spanClass } from "./row-packing";

const SIZES: readonly WidgetSize[] = ["narrow", "half", "full"];

describe("раскладка рядов без пустых мест", () => {
  it.each<[string, WidgetSize[], number[]]>([
    ["треть и половина, дальше — во всю ширину", ["narrow", "half", "full"], [5, 7, 12]],
    ["одинокая половина перед полным рядом", ["half", "full"], [12, 12]],
    ["последний узкий один", ["half", "half", "narrow"], [6, 6, 12]],
    ["три узких", ["narrow", "narrow", "narrow"], [4, 4, 4]],
    ["два узких", ["narrow", "narrow", "full"], [6, 6, 12]],
    ["два узких и половина: половина уходит ниже", ["narrow", "narrow", "half"], [6, 6, 12]],
    ["пусто", [], []],
  ])("%s", (_name, sizes, spans) => {
    expect(packRows(sizes)).toEqual(spans);
  });

  it("любой набор: ряды ровно по 12 колонок и для каждой ширины есть класс", () => {
    const combos = SIZES.flatMap((a) =>
      SIZES.flatMap((b) => SIZES.flatMap((c) => SIZES.map((d) => [a, b, c, d]))),
    );
    for (const sizes of combos) {
      let used = 0;
      for (const span of packRows(sizes)) {
        expect(spanClass(span)).toBe(`lg:col-span-${String(span)}`);
        used += span;
        expect(used).toBeLessThanOrEqual(ROW_COLUMNS);
        if (used === ROW_COLUMNS) used = 0;
      }
      expect(used).toBe(0);
    }
  });
});

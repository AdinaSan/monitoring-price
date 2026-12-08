import { describe, expect, it } from "vitest";
import type { CategoryReportItem } from "@/shared/api";
import { categoryEntries, reportMatrix } from "./report-matrix";

const item = (km: number | null, chain: string, pi: number): CategoryReportItem => ({
  category_id: null,
  km_number: km,
  chain_id: chain,
  pi,
  found: 3,
  total: 4,
  analog: 0,
  analog_share: 0,
  cheaper: 2,
  pricier: 1,
  equal: 0,
});

describe("отчёт «группа × конкурент»", () => {
  it("строки — КМ по номеру (2 раньше 10), колонки — сети по названию; нет пары — пустая ячейка", () => {
    const entries = categoryEntries(
      [item(10, "b", 0.9), item(2, "a", 0.95), item(2, "b", 1.02), item(null, "a", 1)],
      "km",
    );
    const names: Record<string, string> = { a: "Сеть А", b: "Сеть Б" };
    const { chainIds, rows } = reportMatrix(
      entries,
      (group) => (group === null ? "Без КМ" : `КМ ${group}`),
      (id) => names[id ?? ""] ?? "",
    );
    expect(chainIds).toEqual(["a", "b"]);
    expect(rows.map((row) => row.group)).toEqual([null, "2", "10"]);
    const km10 = rows.at(-1);
    expect(km10?.cells[0]).toBeNull();
    expect(km10?.cells[1]).toMatchObject({
      pi: 0.9,
      compare: { cheaper: 2, pricier: 1, equal: 0 },
    });
  });
});

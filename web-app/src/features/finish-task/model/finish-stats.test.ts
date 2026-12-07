import { describe, expect, it } from "vitest";
import { buildRows } from "@/shared/api/collection/mock/fixtures-rows";
import { finishStats } from "./finish-stats";

describe("finishStats (WA-4.07)", () => {
  it("counts marked, not marked, warnings and distinct photos", () => {
    const rows = buildRows("t1", 10, { collected: 6, rework: 0, withOfficeChecked: false });
    const [first, second, ...rest] = rows;
    if (!first || !second) throw new Error("нет строк фикстуры");
    const photo = { id: "p1", url: "u", thumb_url: "u" };
    const marked = [
      { ...first, photos: [photo], warnings: ["extra_zero" as const] },
      { ...second, photos: [photo] },
      ...rest,
    ];
    const stats = finishStats(marked);
    expect(stats.total).toBe(10);
    expect(stats.marked + stats.notMarked).toBe(10);
    expect(stats.notMarked).toBe(rows.filter((row) => row.status === "not_marked").length);
    expect(stats.photos).toBe(1);
    expect(stats.warnings).toBeGreaterThanOrEqual(1);
  });
});

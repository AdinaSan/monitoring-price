import { describe, expect, it } from "vitest";
import { groupRows, isClean, isOpenRemark } from "./review-groups";

const row = (status: Parameters<typeof isClean>[0]["status"], warnings: string[] = []) => ({
  status,
  warnings: warnings.filter(
    (warning): warning is "price_deviation" | "extra_zero" | "our_price_gap" =>
      warning === "price_deviation" || warning === "extra_zero" || warning === "our_price_gap",
  ),
});

describe("группы строк «Проверки»", () => {
  it("делит строки: замечания, на доработке, не отмечены, без замечаний", () => {
    const groups = groupRows([
      row("entered"),
      row("actual"),
      row("attention", ["price_deviation"]),
      row("entered", ["our_price_gap"]),
      row("rework", ["price_deviation"]),
      row("not_marked"),
      row("office_checked"),
    ]);
    expect(groups.clean).toHaveLength(3);
    expect(groups.attention).toHaveLength(2);
    expect(groups.rework).toHaveLength(1);
    expect(groups.notMarked).toHaveLength(1);
  });

  it("одной кнопкой принимаются только отмеченные строки без замечаний", () => {
    expect(isClean(row("entered"))).toBe(true);
    expect(isClean(row("actual"))).toBe(true);
    expect(isClean(row("entered", ["extra_zero"]))).toBe(false);
    expect(isClean(row("attention"))).toBe(false);
    expect(isClean(row("rework"))).toBe(false);
    expect(isClean(row("office_checked"))).toBe(false);
    expect(isClean(row("not_marked"))).toBe(false);
  });

  it("замечание закрыто, когда строку приняли или вернули оператору", () => {
    expect(isOpenRemark(row("attention", ["price_deviation"]))).toBe(true);
    expect(isOpenRemark(row("office_checked", ["price_deviation"]))).toBe(false);
    expect(isOpenRemark(row("rework", ["price_deviation"]))).toBe(false);
    expect(isOpenRemark(row("entered"))).toBe(false);
  });
});

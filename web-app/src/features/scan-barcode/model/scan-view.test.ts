import { describe, expect, it } from "vitest";
import { buildRows } from "@/shared/api/collection/mock/fixtures-rows";
import { PICK_LIMIT, analogCandidates, analogTitle } from "./scan-view";
import { manualEanSchema } from "./manual-ean-schema";

const unitLabel = (unit: string) => (unit === "g" ? "г" : unit);
const rows = buildRows("task-x", 60, { collected: 10, rework: 0, withOfficeChecked: false });

describe("вид результата скана", () => {
  it("заголовок аналога: бренд, описание и фасовка; ничего не известно — null", () => {
    expect(
      analogTitle(
        { brand: "Devzira Gold", description: null, pack_qty: 900, pack_unit: "g" },
        unitLabel,
      ),
    ).toBe("Devzira Gold 900 г");
    expect(
      analogTitle(
        { brand: "Lactel", description: "3,2%", pack_qty: null, pack_unit: null },
        unitLabel,
      ),
    ).toBe("Lactel 3,2%");
    expect(
      analogTitle({ brand: " ", description: null, pack_qty: null, pack_unit: null }, unitLabel),
    ).toBeNull();
    expect(analogTitle(null, unitLabel)).toBeNull();
  });

  it("выбор SKU для аналога: сначала неотмеченные, по поиску, не больше лимита", () => {
    const all = analogCandidates(rows, "");
    expect(all.rows).toHaveLength(PICK_LIMIT);
    expect(all.truncated).toBe(true);
    expect(all.rows[0]?.status).toBe("not_marked");

    const [first] = rows;
    const byCode = analogCandidates(rows, first?.sku.code ?? "");
    expect(byCode.rows.map((row) => row.id)).toEqual([first?.id]);
    expect(byCode.truncated).toBe(false);
  });

  it("ручной ввод: пусто и битый код — ошибки, 12 цифр UPC-A — верно", () => {
    expect(manualEanSchema.safeParse({ ean: "" }).error?.issues[0]?.message).toBe("ean_required");
    expect(manualEanSchema.safeParse({ ean: "4006381333932" }).error?.issues[0]?.message).toBe(
      "ean_invalid",
    );
    expect(manualEanSchema.safeParse({ ean: "036000 291452" }).success).toBe(true);
  });
});

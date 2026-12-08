import { describe, expect, it } from "vitest";
import { readScanHandoff, scanHandoffState } from "@/entities/scan";
import { buildRows } from "@/shared/api/collection/mock/fixtures-rows";
import { MOCK_ANALOG, MOCK_ANALOG_EAN } from "@/shared/api/collection/mock/fixtures-scan";
import type { AppRow } from "@/shared/api/contracts/collection";
import { rowToFormValues } from "./row-form-mapping";
import { isScanPrefilled, withScanPrefill } from "./scan-prefill";

const rows = buildRows("task-x", 20, { collected: 5, rework: 0, withOfficeChecked: false });

function rowWith(status: AppRow["status"]): AppRow {
  const row = rows.find((item) => item.status === status);
  if (!row) throw new Error(`no ${status} row`);
  return row;
}

describe("карточка из сканера (WA-7.02)", () => {
  it("передача от сканера читается из состояния перехода и проверяется схемой", () => {
    const handoff = { ean: MOCK_ANALOG_EAN, analog: MOCK_ANALOG };
    expect(readScanHandoff(scanHandoffState(handoff))).toEqual(handoff);
    expect(readScanHandoff(null)).toBeNull();
    expect(readScanHandoff({ scan: { ean: "123", analog: null } })).toBeNull();
  });

  it("известный аналог: наличие «Аналог», поля аналога, цены очищены", () => {
    const row = rowWith("actual");
    const scan = { ean: MOCK_ANALOG_EAN, analog: MOCK_ANALOG };
    const values = withScanPrefill(rowToFormValues(row, false), row, scan);
    expect(values).toMatchObject({
      availability: "analog",
      analogBrand: "Devzira Gold",
      analogQty: "900",
      analogUnit: "g",
      analogDescription: "",
      shelfPrice: "",
      regularPrice: "",
    });
    expect(isScanPrefilled(row, scan)).toBe(true);
  });

  it("строку, уже сохранённую как аналог, и строку офиса не трогаем", () => {
    const base = rowWith("not_marked");
    const analogRow: AppRow = {
      ...base,
      availability: "analog",
      analog: { brand: "Свой", pack_qty: 1, pack_unit: "kg", description: null },
    };
    const readOnly: AppRow = { ...base, editable: false };
    const scan = { ean: MOCK_ANALOG_EAN, analog: MOCK_ANALOG };
    for (const row of [analogRow, readOnly]) {
      expect(withScanPrefill(rowToFormValues(row, false), row, scan)).toEqual(
        rowToFormValues(row, false),
      );
      expect(isScanPrefilled(row, scan)).toBe(false);
    }
  });
});

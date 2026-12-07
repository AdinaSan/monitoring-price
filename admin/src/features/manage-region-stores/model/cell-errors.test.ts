import { ApiError } from "@pm/api-client";
import { describe, expect, it } from "vitest";
import { cellErrors, isRegionFileColumn } from "./cell-errors";

function validation(paths: string[]): ApiError {
  return new ApiError({
    status: 422,
    requestId: null,
    body: {
      code: "VALIDATION_FAILED",
      message_ru: "Данные не прошли проверку.",
      message_uz: "Maʼlumotlar tekshiruvdan oʻtmadi.",
      message_en: "The data failed validation.",
      details: { fields: paths.map((path) => ({ path, code: "invalid", message: "bad" })) },
    },
  });
}

describe("cellErrors", () => {
  it("разбирает пути rows.<строка>.<колонка>", () => {
    expect(cellErrors(validation(["rows.3.our_price", "rows.12.sap_code"]))).toEqual([
      { row: 3, column: "our_price" },
      { row: 12, column: "sap_code" },
    ]);
  });

  it("пропускает пути не по ячейкам и чужие ошибки", () => {
    expect(cellErrors(validation(["our_store_id"]))).toEqual([]);
    expect(cellErrors(new Error("boom"))).toEqual([]);
  });
});

describe("isRegionFileColumn", () => {
  it("узнаёт колонки с заголовками в словаре", () => {
    expect(isRegionFileColumn("our_price")).toBe(true);
    expect(isRegionFileColumn("name")).toBe(false);
  });
});

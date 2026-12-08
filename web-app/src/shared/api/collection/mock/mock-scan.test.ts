import { describe, expect, it } from "vitest";
import { COLLECTION_ERROR } from "../../contracts/collection";
import { scanResultSchema } from "../../contracts/scan";
import { hasCollectionCode } from "../errors";
import {
  MOCK_ANALOG,
  MOCK_ANALOG_EAN,
  MOCK_ANALOG_SKU_ID,
  MOCK_UNKNOWN_EAN,
} from "./fixtures-scan";
import { ACTIVE_TASK_ID, BUSY_TASK_ID } from "./fixtures-tasks";
import { createMockCollectionApi } from "./mock-collection-api";

const mock = () => createMockCollectionApi({ scenario: "normal", latencyMs: 0 });

async function rowsOf(api: ReturnType<typeof mock>) {
  return (await api.getRows(ACTIVE_TASK_ID)).rows;
}

describe("мок сканера по docs/scan-contract.md", () => {
  it("штрихкод SKU корзины → in_basket с его строкой", async () => {
    const api = mock();
    const [row] = await rowsOf(api);
    const ean = row?.sku.ean ?? "";
    const result = await api.scanBarcode(ACTIVE_TASK_ID, ean);
    expect(scanResultSchema.parse(result)).toEqual({
      result: "in_basket",
      ean,
      row_id: row?.id,
      analog: null,
    });
  });

  it("привязанный ранее аналог → analog: строка SKU в этом задании и поля аналога", async () => {
    const api = mock();
    const target = (await rowsOf(api)).find((row) => row.sku.id === MOCK_ANALOG_SKU_ID);
    const result = await api.scanBarcode(ACTIVE_TASK_ID, MOCK_ANALOG_EAN);
    expect(result).toEqual({
      result: "analog",
      ean: MOCK_ANALOG_EAN,
      row_id: target?.id,
      analog: MOCK_ANALOG,
    });
  });

  it("неизвестный код → not_found; после привязки — analog к выбранной строке", async () => {
    const api = mock();
    const row = (await rowsOf(api)).find((item) => item.status === "not_marked");
    const rowId = row?.id ?? "";
    expect((await api.scanBarcode(ACTIVE_TASK_ID, MOCK_UNKNOWN_EAN)).result).toBe("not_found");

    await expect(api.linkAnalog(ACTIVE_TASK_ID, MOCK_UNKNOWN_EAN, rowId)).resolves.toEqual({
      row_id: rowId,
    });
    const again = await api.scanBarcode(ACTIVE_TASK_ID, MOCK_UNKNOWN_EAN);
    expect(again).toMatchObject({ result: "analog", row_id: rowId, analog: null });
  });

  it("битый код → 422 VALIDATION_FAILED; чужой маркет → 409 TASK_NOT_LOCKED_BY_YOU", async () => {
    const api = mock();
    const invalid: unknown = await api
      .scanBarcode(ACTIVE_TASK_ID, "4780000000001")
      .catch((e: unknown) => e);
    expect(hasCollectionCode(invalid, COLLECTION_ERROR.VALIDATION_FAILED)).toBe(true);
    const busy: unknown = await api
      .scanBarcode(BUSY_TASK_ID, MOCK_UNKNOWN_EAN)
      .catch((e: unknown) => e);
    expect(hasCollectionCode(busy, COLLECTION_ERROR.TASK_NOT_LOCKED_BY_YOU)).toBe(true);
  });

  it("код SKU корзины аналогом не привязать; строка должна быть из задания", async () => {
    const api = mock();
    const [first, second] = await rowsOf(api);
    const inBasket: unknown = await api
      .linkAnalog(ACTIVE_TASK_ID, first?.sku.ean ?? "", second?.id ?? "")
      .catch((e: unknown) => e);
    expect(hasCollectionCode(inBasket, COLLECTION_ERROR.VALIDATION_FAILED)).toBe(true);
    const foreign: unknown = await api
      .linkAnalog(ACTIVE_TASK_ID, MOCK_UNKNOWN_EAN, "task-other-row-1")
      .catch((e: unknown) => e);
    expect(hasCollectionCode(foreign, COLLECTION_ERROR.VALIDATION_FAILED)).toBe(true);
  });
});

import { isCanonicalEan } from "../../../lib/barcode/ean";
import type { AppRow } from "../../contracts/collection";
import { SCAN_FIELD_ERROR, type ScanAnalog, type ScanResult } from "../../contracts/scan";
import type { CollectionApi } from "../collection-api";
import { MOCK_ANALOG, MOCK_ANALOG_EAN, MOCK_ANALOG_SKU_ID } from "./fixtures-scan";
import { fail, type MockState } from "./mock-state";
import type { MockTaskRecord } from "./fixtures-tasks";

const HTTP_UNPROCESSABLE = 422;

/** Привязка штрихкода к SKU корзины: `sourceRowId` — строка последней привязки (оттуда берутся поля аналога). */
interface Binding {
  skuId: string;
  sourceRowId: string | null;
  /** Поля аналога из прошлых волн (только у засеянных привязок). */
  seed: ScanAnalog | null;
}

export interface MockScanDeps {
  state: MockState;
  requireMine: (taskId: string) => MockTaskRecord;
  delay: () => Promise<void>;
}

function invalid(path: string, code: string) {
  return fail(HTTP_UNPROCESSABLE, "VALIDATION_FAILED", {
    fields: [{ path, code, message: code }],
  });
}

function analogOfRow(row: AppRow | undefined): ScanAnalog | null {
  if (row?.availability !== "analog" || !row.analog) return null;
  const { brand, description, pack_qty, pack_unit } = row.analog;
  return { brand, description, pack_qty, pack_unit };
}

/**
 * Мок сканера по `docs/scan-contract.md`: код SKU корзины → `in_basket`, привязанный ранее → `analog`
 * (поля — из строки, где аналог сохранили), иначе `not_found`. Привязки живут, пока открыта страница.
 */
export function createMockScan({
  state,
  requireMine,
  delay,
}: MockScanDeps): Pick<CollectionApi, "scanBarcode" | "linkAnalog"> {
  const bindings = new Map<string, Binding>([
    [MOCK_ANALOG_EAN, { skuId: MOCK_ANALOG_SKU_ID, sourceRowId: null, seed: MOCK_ANALOG }],
  ]);

  function sourceRow(rowId: string | null): AppRow | undefined {
    if (rowId === null) return undefined;
    return state.rows(state.taskIdOfRow(rowId)).find((row) => row.id === rowId);
  }

  return {
    async scanBarcode(taskId, ean): Promise<ScanResult> {
      await delay();
      if (!isCanonicalEan(ean)) throw invalid("ean", SCAN_FIELD_ERROR.EAN_INVALID);
      requireMine(taskId);
      const rows = state.rows(taskId);
      const own = rows.find((row) => row.sku.ean === ean);
      if (own) return { result: "in_basket", ean, row_id: own.id, analog: null };
      const binding = bindings.get(ean);
      const target = binding && rows.find((row) => row.sku.id === binding.skuId);
      if (binding && target) {
        const analog = analogOfRow(sourceRow(binding.sourceRowId)) ?? binding.seed;
        return { result: "analog", ean, row_id: target.id, analog };
      }
      return { result: "not_found", ean, row_id: null, analog: null };
    },
    async linkAnalog(taskId, ean, rowId) {
      await delay();
      if (!isCanonicalEan(ean)) throw invalid("ean", SCAN_FIELD_ERROR.EAN_INVALID);
      const record = requireMine(taskId);
      const rows = state.rows(taskId);
      const row = rows.find((item) => item.id === rowId);
      if (!row) throw invalid("row_id", SCAN_FIELD_ERROR.ROW_NOT_IN_TASK);
      if (rows.some((item) => item.sku.ean === ean)) {
        throw invalid("ean", SCAN_FIELD_ERROR.EAN_IN_BASKET);
      }
      bindings.set(ean, { skuId: row.sku.id, sourceRowId: row.id, seed: null });
      state.touch(record);
      return { row_id: row.id };
    },
  };
}

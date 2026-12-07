import { adminApi, type ImportReportRequest } from "@/shared/api";
import {
  fromBasketSession,
  fromSkuSession,
  type ImportKind,
  type ImportView,
} from "../model/import-view";

/** Поля формы загрузки версии корзины; у справочника SKU формы нет. */
export interface UploadFields {
  validFrom: string;
  salesPeriodFrom?: string;
  salesPeriodTo?: string;
}

/** Операции загрузки одного вида: UI работает с `ImportView` и не знает, какой это эндпоинт. */
export interface ImportAdapter {
  upload: (file: File, fields: UploadFields) => Promise<ImportView>;
  get: (importId: string, request: ImportReportRequest) => Promise<ImportView>;
  apply: (importId: string) => Promise<ImportView>;
  discard: (importId: string) => Promise<void>;
}

export function importAdapter(kind: ImportKind): ImportAdapter {
  if (kind.type === "sku") {
    return {
      upload: async (file) => fromSkuSession(await adminApi.uploadSkuImport(file)),
      get: async (id, request) => fromSkuSession(await adminApi.getSkuImport(id, request)),
      apply: async (id) => fromSkuSession(await adminApi.applySkuImport(id)),
      discard: (id) => adminApi.discardSkuImport(id),
    };
  }
  const { basketId } = kind;
  return {
    upload: async (file, fields) =>
      fromBasketSession(
        await adminApi.uploadBasketImport(basketId, {
          file,
          valid_from: fields.validFrom,
          sales_period_from: fields.salesPeriodFrom,
          sales_period_to: fields.salesPeriodTo,
        }),
      ),
    get: async (id, request) =>
      fromBasketSession(await adminApi.getBasketImport(basketId, id, request)),
    apply: async (id) => fromBasketSession(await adminApi.applyBasketImport(basketId, id)),
    discard: (id) => adminApi.discardBasketImport(basketId, id),
  };
}

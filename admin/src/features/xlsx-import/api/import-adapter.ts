import { adminApi, type ImportReportRequest } from "@/shared/api";
import {
  fromBasketSession,
  fromCompetitorSession,
  fromHistorySession,
  fromPricingSession,
  fromSkuSession,
  type ImportKind,
  type ImportView,
} from "../model/import-view";

/**
 * Поля формы загрузки: у версии корзины — «Действует с» и период продаж, у прошлой волны — корзина, регион
 * и дата старта волны (`validFrom`); у «Цен и продаж» — только период продаж; у справочника SKU
 * и конкурентов формы нет.
 */
export interface UploadFields {
  validFrom: string;
  basketId?: string;
  regionId?: string;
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
  if (kind.type === "pricing") {
    return {
      upload: async (file, fields) =>
        fromPricingSession(
          await adminApi.uploadSkuPricingImport({
            file,
            sales_period_from: fields.salesPeriodFrom,
            sales_period_to: fields.salesPeriodTo,
          }),
        ),
      get: async (id, request) =>
        fromPricingSession(await adminApi.getSkuPricingImport(id, request)),
      apply: async (id) => fromPricingSession(await adminApi.applySkuPricingImport(id)),
      discard: (id) => adminApi.discardSkuPricingImport(id),
    };
  }
  if (kind.type === "history") {
    return {
      upload: async (file, fields) =>
        fromHistorySession(
          await adminApi.uploadHistoryImport({
            file,
            basket_id: fields.basketId ?? "",
            region_id: fields.regionId ?? "",
            wave_date: fields.validFrom,
          }),
        ),
      get: async (id, request) => fromHistorySession(await adminApi.getHistoryImport(id, request)),
      apply: async (id) => fromHistorySession(await adminApi.applyHistoryImport(id)),
      discard: (id) => adminApi.discardHistoryImport(id),
    };
  }
  if (kind.type === "competitor") {
    return {
      upload: async (file) => fromCompetitorSession(await adminApi.uploadCompetitorsImport(file)),
      get: async (id, request) =>
        fromCompetitorSession(await adminApi.getCompetitorsImport(id, request)),
      apply: async (id) => fromCompetitorSession(await adminApi.applyCompetitorsImport(id)),
      discard: (id) => adminApi.discardCompetitorsImport(id),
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

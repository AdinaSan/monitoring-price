import type {
  BasketImportSession,
  BasketImportUpload,
  DownloadedFile,
  ImportRowFilter,
  RegionPricesResult,
  SkuImportSession,
} from "./types-baskets";

/** Страница отчёта загрузки: номер, размер и фильтр строк (`all` | `errors` | `warnings`). */
export interface ImportReportRequest {
  page: number;
  pageSize: number;
  filter: ImportRowFilter;
}

/**
 * Загрузка xlsx (`Admin · Settings · Catalog`, `· Basket versions`), только `settings.manage`.
 * Файл проверяется целиком и ничего не записывает до `apply`; сессия живёт 24 часа.
 * Ошибки: 422 `IMPORT_FILE_INVALID` (`details.reason`), 413 `PAYLOAD_TOO_LARGE`, 409 `IMPORT_HAS_ERRORS` /
 * `IMPORT_OUTDATED` / `IMPORT_ALREADY_APPLIED` / `BASKET_ARCHIVED`, 410 `IMPORT_EXPIRED` / `IMPORT_DISCARDED`.
 */
export interface ImportsApi {
  /** `GET /admin/skus/import/template`: xlsx-шаблон справочника. */
  downloadSkuImportTemplate: () => Promise<DownloadedFile>;
  /** `GET /admin/baskets/versions/import/template`: xlsx-шаблон файла версии корзины (любой корзины). */
  downloadBasketImportTemplate: () => Promise<DownloadedFile>;
  /** `POST /admin/skus/imports` (multipart `file`). */
  uploadSkuImport: (file: File) => Promise<SkuImportSession>;
  /** `GET /admin/skus/imports/{importId}`. */
  getSkuImport: (importId: string, request: ImportReportRequest) => Promise<SkuImportSession>;
  /** `POST /admin/skus/imports/{importId}/apply`: идемпотентно. */
  applySkuImport: (importId: string) => Promise<SkuImportSession>;
  /** `DELETE /admin/skus/imports/{importId}`: безопасно повторять. */
  discardSkuImport: (importId: string) => Promise<void>;
  /** `POST /admin/baskets/{id}/versions/imports` (multipart). */
  uploadBasketImport: (
    basketId: string,
    upload: BasketImportUpload,
  ) => Promise<BasketImportSession>;
  /** `GET /admin/baskets/{id}/versions/imports/{importId}`. */
  getBasketImport: (
    basketId: string,
    importId: string,
    request: ImportReportRequest,
  ) => Promise<BasketImportSession>;
  /** `POST …/imports/{importId}/apply`: новая версия становится активной, прежняя — `superseded`. */
  applyBasketImport: (basketId: string, importId: string) => Promise<BasketImportSession>;
  /** `DELETE …/imports/{importId}`. */
  discardBasketImport: (basketId: string, importId: string) => Promise<void>;
  /**
   * `POST /admin/baskets/{id}/versions/{versionId}/store-prices/import` (multipart `file` + `our_store_id`):
   * цены магазина Korzinka (регион) в версию корзины сразу, без предпросмотра. SKU вне версии — в `skipped`;
   * ошибка в ячейке — 422 `VALIDATION_FAILED` с путями `rows.<строка>.<колонка>`, файл не применяется.
   */
  importRegionPrices: (
    basketId: string,
    versionId: string,
    file: File,
    ourStoreId: string,
  ) => Promise<RegionPricesResult>;
}

import type { DownloadedFile } from "./types-baskets";
import type { CreateExportRequest, ExportJob } from "./types-exports";

/** Выгрузки xlsx (`Admin · Exports`, право `export.create`). */
export interface ExportsApi {
  /** `POST /admin/exports` (202): выгрузка в очереди, файл собирается в фоне. */
  createExport: (body: CreateExportRequest) => Promise<ExportJob>;
  /** `GET /admin/exports`: история, новые первыми (своя; у суперадмина — все). */
  listExports: () => Promise<ExportJob[]>;
  /** `GET /admin/exports/{id}/file`: готовый файл; не готов — 409, удалён — 410. */
  downloadExport: (id: string) => Promise<DownloadedFile>;
  /** `POST /admin/exports/{id}/retry` (202): только упавшую. */
  retryExport: (id: string) => Promise<ExportJob>;
  /** `POST /admin/exports/{id}/revoke-links`: временные ссылки на фото перестают открываться. */
  revokeExportLinks: (id: string) => Promise<ExportJob>;
}

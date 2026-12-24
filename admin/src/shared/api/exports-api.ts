import type { DownloadedFile } from "./types-baskets";
import type {
  CreateExportRequest,
  ExportJob,
  ExportPreview,
  ExportPreviewQuery,
} from "./types-exports";

/** Выгрузки xlsx (`Admin · Exports`, право `export.create`). */
export interface ExportsApi {
  /** `GET /admin/exports/preview`: сколько маркетов сбора попадёт в файл и срок временных ссылок. */
  previewExport: (query: ExportPreviewQuery) => Promise<ExportPreview>;
  /** `POST /admin/exports` (202): выгрузка в очереди; выгружать нечего — 409 `EXPORT_NOTHING_TO_EXPORT`. */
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

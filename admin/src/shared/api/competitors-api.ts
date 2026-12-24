import type { ImportReportRequest } from "./imports-api";
import type { DownloadedFile } from "./types-baskets";
import type {
  Competitor,
  CompetitorImportSession,
  CompetitorPage,
  CompetitorsQuery,
  CompetitorStoreInput,
  CreateCompetitorRequest,
} from "./types-competitors";

/**
 * Экран «Конкуренты» (`Admin · Settings · Locations`): конкуренты с вложенными маркетами, создание одним
 * запросом и загрузка xlsx. Запись — `settings.manage`; чтение ограничено регионами сотрудника.
 */
export interface CompetitorsApi {
  /** `GET /admin/competitors`: конкуренты с маркетами под фильтры и регионами, где основной уже есть. */
  listCompetitors: (query: CompetitorsQuery) => Promise<CompetitorPage>;
  /**
   * `POST /admin/competitors`: конкурент и его маркеты одной транзакцией. 409 `LOCATION_NAME_TAKEN`;
   * ошибка маркета (`LOCATION_ARCHIVED`, `STORE_PAIR_REGION_MISMATCH`…) — с `details.store_index`.
   */
  createCompetitor: (body: CreateCompetitorRequest) => Promise<Competitor>;
  /** `POST /admin/competitors/{id}/stores`: маркеты существующего конкурента, все или ни одного. */
  addCompetitorStores: (id: string, stores: readonly CompetitorStoreInput[]) => Promise<Competitor>;

  /** `GET /admin/competitors/import/template`. */
  downloadCompetitorsImportTemplate: () => Promise<DownloadedFile>;
  /** `POST /admin/competitors/imports` (multipart `file`): проверка без записи. */
  uploadCompetitorsImport: (file: File) => Promise<CompetitorImportSession>;
  getCompetitorsImport: (
    importId: string,
    request: ImportReportRequest,
  ) => Promise<CompetitorImportSession>;
  /** `POST …/{importId}/apply`: идемпотентно; существующие маркеты не меняются. */
  applyCompetitorsImport: (importId: string) => Promise<CompetitorImportSession>;
  discardCompetitorsImport: (importId: string) => Promise<void>;
}

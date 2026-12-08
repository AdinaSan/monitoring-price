import type {
  SyncRowItem,
  SyncRowsResponse,
  AppPhoto,
  AppPromoType,
  AppRow,
  AppTask,
  FinishSummary,
  MarkActualBody,
  MarkActualResponse,
  PatchRowBody,
  RowsResponse,
  TakeTaskBody,
  TasksResponse,
} from "../contracts/collection";
import type { LinkAnalogResponse, ScanResult } from "../contracts/scan";

/** Методы API сбора цен Mini App (`backend/docs/contracts/app-collection.md`). Реализации: HTTP и dev-мок. */
export interface CollectionApi {
  /** `GET /app/tasks`: мои и свободные задания, параметры блокировки. */
  getTasks(): Promise<TasksResponse>;
  /** `POST /app/tasks/{id}/take`: взять маркет; `release_current` освобождает текущий. */
  takeTask(taskId: string, body: TakeTaskBody): Promise<AppTask>;
  /** `POST /app/tasks/{id}/release`: освободить свой маркет (204, повтор безопасен). */
  releaseTask(taskId: string): Promise<void>;
  /** `POST /app/tasks/{id}/finish`: завершить сбор — «Собрано», блокировка снята; повтор отдаёт ту же сводку. */
  finishTask(taskId: string): Promise<FinishSummary>;
  /** `GET /app/tasks/{id}/rows`: все строки задания одним ответом. */
  getRows(taskId: string): Promise<RowsResponse>;
  /** `PATCH /app/rows/{id}` с `Idempotency-Key`: цена, наличие, комментарий. */
  patchRow(rowId: string, body: PatchRowBody, idempotencyKey: string): Promise<AppRow>;
  /** `POST /app/rows/actual` с `Idempotency-Key`: «✓ Актуально» для строк или категории. */
  markActual(body: MarkActualBody, idempotencyKey: string): Promise<MarkActualResponse>;
  /** `GET /app/promo-types`: механики промо для карточки, в порядке показа. */
  getPromoTypes(): Promise<AppPromoType[]>;
  /** `POST /app/photos` (multipart): повтор с тем же `clientPhotoId` не создаёт дубль. */
  uploadPhoto(input: PhotoUploadInput): Promise<AppPhoto>;
  /** `POST /app/sync/rows`: очередь правок с телефона, итог по каждой (WA-4.05, BE-4.06). */
  syncRows(items: readonly SyncRowItem[]): Promise<SyncRowsResponse>;
  /** `GET /app/tasks/{id}/scan/{ean}`: что за штрихкод — SKU корзины, известный аналог или неизвестный (`docs/scan-contract.md`). */
  scanBarcode(taskId: string, ean: string): Promise<ScanResult>;
  /** `POST /app/tasks/{id}/scan/{ean}/analog`: запомнить штрихкод как аналог SKU строки; повтор безопасен. */
  linkAnalog(taskId: string, ean: string, rowId: string): Promise<LinkAnalogResponse>;
}

/** Фото из очереди телефона: файл уже сжат до ~1600 px. */
export interface PhotoUploadInput {
  clientPhotoId: string;
  rowIds: readonly string[];
  /** Когда снято, ISO 8601. */
  takenAt: string;
  file: Blob;
}

import type {
  AcceptRowRequest,
  BulkAcceptRequest,
  BulkAcceptResult,
  ReturnRowRequest,
  ReviewRow,
  ReviewRowFilter,
  ReviewRowState,
  ReviewStore,
  ReviewStoresQuery,
  RowHistory,
  ThanksRowRequest,
} from "./types-review";

/** «Проверка» (`Admin · Review`): чтение — `review.view`, действия — `review.edit`, утверждение — `review.approve`. */
export interface ReviewApi {
  /** `GET /admin/review/stores`: маркеты волны своих регионов, строки по статусам, блоки передачи/утверждения. */
  listReviewStores: (query: ReviewStoresQuery) => Promise<ReviewStore[]>;
  /** `GET /admin/review/stores/{id}/rows`: строки маркета с прошлой ценой, отклонением и фото. */
  listReviewRows: (taskId: string, filter: ReviewRowFilter) => Promise<ReviewRow[]>;
  /** `GET /admin/rows/{id}/history`: история строки (кто, когда, что было и стало). */
  getRowHistory: (rowId: string) => Promise<RowHistory>;
  /** `POST /admin/rows/{id}/accept`: 409 `ROW_VERSION_CONFLICT` (в `details.row` — актуальная) или `CONFLICT`. */
  acceptRow: (rowId: string, body: AcceptRowRequest) => Promise<ReviewRowState>;
  /** `POST /admin/rows/{id}/return`: причина и комментарий; маркет «Собрано» → «На доработке». */
  returnRow: (rowId: string, body: ReturnRowRequest) => Promise<ReviewRowState>;
  /** `POST /admin/rows/{id}/thanks`: благодарность в историю, строка не меняется. */
  thankRow: (rowId: string, body: ThanksRowRequest) => Promise<ReviewRowState>;
  /** `POST /admin/rows/accept-bulk`: итог по каждой строке. */
  acceptRows: (body: BulkAcceptRequest) => Promise<BulkAcceptResult>;
  /** `POST /admin/review/stores/{id}/send-to-approval` (204): 409 с `details.reason`. */
  sendToApproval: (taskId: string, version: number, acceptNotMarked?: boolean) => Promise<void>;
  /** `POST /admin/review/stores/{id}/approve` (204): 403 `four_eyes`, 409 с `details.reason`. */
  approveStore: (taskId: string, version: number, acceptNotMarked?: boolean) => Promise<void>;
}

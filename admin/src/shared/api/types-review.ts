import type { components, operations } from "@pm/api-client";

type Schemas = components["schemas"];

/** «Проверка» (`Admin · Review`): типы — из сгенерированной схемы. */
export type ReviewStore = Schemas["ReviewStore"];
export type ReviewRow = Schemas["ReviewRow"];
export type ReviewRowState = Schemas["ReviewRowState"];
export type AcceptRowRequest = Schemas["AcceptRowRequest"];
export type ReturnRowRequest = Schemas["ReturnRowRequest"];
export type ThanksRowRequest = Schemas["ThanksRowRequest"];
export type BulkAcceptRequest = Schemas["BulkAcceptRequest"];
export type BulkAcceptResult = Schemas["BulkAcceptResult"];
export type BulkAcceptOutcome = BulkAcceptResult["results"][number]["outcome"];
export type RowHistory = Schemas["RowHistory"];
export type RowHistoryItem = RowHistory["items"][number];

export type ReviewStoresQuery = NonNullable<operations["reviewStoresList"]["parameters"]["query"]>;
export type ReviewRowFilter = NonNullable<
  NonNullable<operations["reviewStoresRows"]["parameters"]["query"]>["filter"]
>;
export type ReturnReason = ReturnRowRequest["reason"];
export type SendBlock = NonNullable<ReviewStore["send_block"]>;
export type ApproveBlock = NonNullable<ReviewStore["approve_block"]>;
export type ReviewMarketStatus = ReviewStore["status"];
export type ReviewRowStatus = ReviewRow["status"];

export const RETURN_REASONS = [
  "photo",
  "price",
  "analog",
  "other",
] as const satisfies readonly ReturnReason[];

export const REVIEW_ROW_FILTERS = [
  "all",
  "warnings",
  "not_checked",
  "rework",
] as const satisfies readonly ReviewRowFilter[];

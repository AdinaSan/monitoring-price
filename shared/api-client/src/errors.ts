import type { components } from "./generated/schema";

type Schemas = components["schemas"];

/** Error body returned by the backend: {code, message_ru, message_uz, message_en, details}. */
export type ErrorBody = Schemas["ErrorResponse"];

/** Machine-readable error code; the set comes from the backend OpenAPI enum. */
export type ErrorCode = ErrorBody["code"];

export type ErrorDetails = ErrorBody["details"];

export type ValidationFieldError = Schemas["ValidationFieldError"];

/** The backend answered with a non-2xx status and a standard error body. */
export class ApiError extends Error {
  readonly kind = "api";
  readonly code: ErrorCode;
  readonly status: number;
  readonly messageRu: string;
  readonly messageUz: string;
  readonly messageEn: string;
  readonly details: ErrorDetails;
  readonly requestId: string | null;

  constructor(params: { body: ErrorBody; status: number; requestId: string | null }) {
    super(params.body.message_en);
    this.name = "ApiError";
    this.code = params.body.code;
    this.status = params.status;
    this.messageRu = params.body.message_ru;
    this.messageUz = params.body.message_uz;
    this.messageEn = params.body.message_en;
    this.details = params.body.details;
    this.requestId = params.requestId;
  }
}

/** Non-2xx response whose body is not in the standard error format (proxy, gateway, HTML page). */
export class UnexpectedResponseError extends Error {
  readonly kind = "unexpected";
  readonly status: number;
  readonly requestId: string | null;

  constructor(params: { status: number; statusText: string; requestId: string | null }) {
    super(`Unexpected response: ${params.status} ${params.statusText}`.trim());
    this.name = "UnexpectedResponseError";
    this.status = params.status;
    this.requestId = params.requestId;
  }
}

/** The request never got a response: offline, DNS, CORS, timeout, abort. */
export class NetworkError extends Error {
  readonly kind = "network";
  readonly requestId: string | null;

  constructor(params: { cause: unknown; requestId: string | null }) {
    super("Network request failed", { cause: params.cause });
    this.name = "NetworkError";
    this.requestId = params.requestId;
  }
}

export type ClientError = ApiError | UnexpectedResponseError | NetworkError;

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function isNetworkError(error: unknown): error is NetworkError {
  return error instanceof NetworkError;
}

export function isClientError(error: unknown): error is ClientError {
  return (
    error instanceof ApiError ||
    error instanceof UnexpectedResponseError ||
    error instanceof NetworkError
  );
}

/** True when the error is an ApiError with the given code. */
export function hasErrorCode(error: unknown, code: ErrorCode): error is ApiError {
  return isApiError(error) && error.code === code;
}

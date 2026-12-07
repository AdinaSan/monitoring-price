/** HTTP headers used by the API (see backend/docs/api-conventions.md). */
export const HttpHeader = {
  RequestId: "X-Request-Id",
  IdempotencyKey: "Idempotency-Key",
  Authorization: "Authorization",
} as const;

export const BEARER_SCHEME = "Bearer";

export const HTTP_UNAUTHORIZED = 401;

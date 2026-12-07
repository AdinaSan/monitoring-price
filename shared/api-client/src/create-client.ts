import createClient from "openapi-fetch";
import { HttpHeader } from "./constants";
import type { ApiError } from "./errors";
import type { paths } from "./generated/schema";
import { createMiddlewares, type AuthMode } from "./middleware";
import { createFetchWrapper, type RefreshAuth } from "./refresh";

export interface ApiClientOptions {
  /** Backend origin, e.g. `https://api.example.uz` (the `/api/v1/...` prefix is part of the paths). */
  baseUrl: string;
  /** `'cookie'` for the admin panel, `{ getToken }` for the Mini App. */
  auth: AuthMode;
  /** Called on every 401 before the error is thrown (redirect to login, refresh the session). */
  onUnauthorized?: (error: ApiError) => void;
  /**
   * Async session restore, called on a 401 before `onUnauthorized`. Concurrent 401s share one call.
   * Resolves `true` → the original request is retried once with the token from `getToken`;
   * `false` (or a rejection) → `onUnauthorized` fires and the `ApiError` is thrown.
   * Absent → a 401 goes straight to `onUnauthorized`. Do not use it on the client that performs the login itself.
   */
  refreshAuth?: RefreshAuth;
  /** Per-request timeout, ms; a timed-out request throws `NetworkError`. No timeout by default. */
  timeoutMs?: number;
  /** Request id header name; defaults to `X-Request-Id`. */
  requestIdHeader?: string;
  /** Request id generator; defaults to `crypto.randomUUID`. */
  createRequestId?: () => string;
  /** Custom fetch (tests, SSR). */
  fetch?: typeof globalThis.fetch;
}

function defaultRequestId(): string {
  return crypto.randomUUID();
}

/**
 * Typed API client built on openapi-fetch. Non-2xx responses and network failures are
 * thrown as `ApiError` / `UnexpectedResponseError` / `NetworkError`, so `data` of a
 * resolved call is always the success body (convenient for TanStack Query).
 */
export function createApiClient(options: ApiClientOptions) {
  const client = createClient<paths>({
    baseUrl: options.baseUrl,
    fetch: createFetchWrapper({
      auth: options.auth,
      refreshAuth: options.refreshAuth,
      timeoutMs: options.timeoutMs,
      fetch: options.fetch,
    }),
    credentials: options.auth === "cookie" ? "include" : "omit",
  });
  client.use(
    ...createMiddlewares({
      auth: options.auth,
      onUnauthorized: options.onUnauthorized,
      requestIdHeader: options.requestIdHeader ?? HttpHeader.RequestId,
      createRequestId: options.createRequestId ?? defaultRequestId,
    }),
  );
  return client;
}

export type ApiClient = ReturnType<typeof createApiClient>;

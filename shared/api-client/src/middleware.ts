import type { Middleware } from "openapi-fetch";
import { BEARER_SCHEME, HTTP_UNAUTHORIZED, HttpHeader } from "./constants";
import { ApiError, NetworkError, UnexpectedResponseError, isClientError } from "./errors";
import { readErrorBody } from "./parse-error";

export type TokenProvider = () => string | null | undefined | Promise<string | null | undefined>;

/** `'cookie'` — admin session cookie (credentials: include); `{ getToken }` — Mini App Bearer token. */
export type AuthMode = "cookie" | { getToken: TokenProvider };

export interface MiddlewareOptions {
  auth: AuthMode;
  onUnauthorized?: (error: ApiError) => void;
  /** Header carrying the request id. */
  requestIdHeader: string;
  /** Generates the id of a request. */
  createRequestId: () => string;
}

/** Sets Authorization (Bearer mode) and the request id header on every outgoing request. */
function createRequestMiddleware(options: MiddlewareOptions): Middleware {
  return {
    async onRequest({ request }) {
      if (!request.headers.has(options.requestIdHeader)) {
        request.headers.set(options.requestIdHeader, options.createRequestId());
      }
      if (options.auth !== "cookie" && !request.headers.has(HttpHeader.Authorization)) {
        const token = await options.auth.getToken();
        if (token) request.headers.set(HttpHeader.Authorization, `${BEARER_SCHEME} ${token}`);
      }
      return request;
    },
  };
}

/** Turns non-2xx responses into thrown ApiError / UnexpectedResponseError. */
function createResponseMiddleware(options: MiddlewareOptions): Middleware {
  return {
    async onResponse({ request, response }) {
      if (response.ok) return response;
      const requestId =
        response.headers.get(options.requestIdHeader) ??
        request.headers.get(options.requestIdHeader);
      const body = await readErrorBody(response);
      if (!body) {
        throw new UnexpectedResponseError({
          status: response.status,
          statusText: response.statusText,
          requestId,
        });
      }
      const error = new ApiError({ body, status: response.status, requestId });
      if (response.status === HTTP_UNAUTHORIZED) options.onUnauthorized?.(error);
      throw error;
    },
    onError({ request, error }) {
      if (isClientError(error)) return error;
      return new NetworkError({
        cause: error,
        requestId: request.headers.get(options.requestIdHeader),
      });
    },
  };
}

export function createMiddlewares(options: MiddlewareOptions): Middleware[] {
  return [createRequestMiddleware(options), createResponseMiddleware(options)];
}

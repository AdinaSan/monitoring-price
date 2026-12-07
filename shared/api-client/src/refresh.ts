import { HttpHeader, BEARER_SCHEME, HTTP_UNAUTHORIZED } from "./constants";
import type { AuthMode } from "./middleware";

/** Async hook: restore the session (silent re-login); `true` — the request may be retried once. */
export type RefreshAuth = () => Promise<boolean>;

export interface FetchWrapperOptions {
  auth: AuthMode;
  refreshAuth?: RefreshAuth;
  /** Per-request timeout, ms. Aborts the request (surfaced as `NetworkError`). */
  timeoutMs?: number;
  fetch?: typeof globalThis.fetch;
}

/**
 * Wraps `fetch` with the per-request timeout and the 401 refresh-and-retry flow.
 * Lives at the fetch level (not in a middleware) so the original request can be cloned
 * before its body is consumed. Concurrent 401s share one `refreshAuth` call (single-flight);
 * each request is retried at most once, so a repeated 401 goes to the caller.
 */
export function createFetchWrapper(options: FetchWrapperOptions): typeof globalThis.fetch {
  const base = options.fetch ?? globalThis.fetch.bind(globalThis);
  let inFlight: Promise<boolean> | null = null;
  /** Bumped after every finished refresh: a request that started earlier just retries. */
  let generation = 0;

  /** A rejected hook counts as "not restored": the caller still gets the original 401. */
  async function runRefresh(): Promise<boolean> {
    try {
      return (await options.refreshAuth?.()) === true;
    } catch {
      return false;
    }
  }

  function refresh(): Promise<boolean> {
    inFlight ??= runRefresh().finally(() => {
      generation += 1;
      inFlight = null;
    });
    return inFlight;
  }

  function withTimeout(request: Request): Request {
    if (options.timeoutMs === undefined) return request;
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(options.timeoutMs)]);
    return new Request(request, { signal });
  }

  async function withFreshToken(request: Request): Promise<Request> {
    if (options.auth === "cookie") return request;
    const token = await options.auth.getToken();
    const retry = new Request(request);
    if (token) retry.headers.set(HttpHeader.Authorization, `${BEARER_SCHEME} ${token}`);
    else retry.headers.delete(HttpHeader.Authorization);
    return retry;
  }

  const wrapped = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    if (!options.refreshAuth) return base(withTimeout(request));

    const spare = request.clone();
    const startedAt = generation;
    const response = await base(withTimeout(request));
    if (response.status !== HTTP_UNAUTHORIZED) return response;

    const restored = generation !== startedAt && inFlight === null ? true : await refresh();
    if (!restored) return response;
    return base(withTimeout(await withFreshToken(spare)));
  };
  return Object.assign(wrapped, { preconnect: () => undefined });
}

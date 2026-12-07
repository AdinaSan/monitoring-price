import { describe, expect, it } from "bun:test";
import { resources } from "@pm/i18n";
import {
  ApiError,
  NetworkError,
  UnexpectedResponseError,
  createApiClient,
  getErrorMessage,
  type ApiClientOptions,
} from "./index";

const HEALTH_PATH = "/api/v1/health";
const BASE_URL = "http://api.test";
const REQUEST_ID = "req-123";

const healthBody = { status: "ok" };

const errorBody = {
  code: "VALIDATION_FAILED",
  message_ru: "Данные не прошли проверку.",
  message_uz: "Maʼlumotlar tekshiruvdan oʻtmadi.",
  message_en: "Validation failed.",
  details: { fields: [{ path: "price", code: "too_small", message: "Too small" }] },
};

interface Captured {
  requests: Request[];
}

function makeFetch(
  respond: (request: Request) => Response | Promise<Response>,
): typeof fetch & Captured {
  const requests: Request[] = [];
  const fn = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    requests.push(request);
    return respond(request);
  };
  return Object.assign(fn, { requests, preconnect: () => undefined });
}

function json(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

function client(fetchImpl: typeof fetch, extra: Partial<ApiClientOptions> = {}) {
  return createApiClient({
    baseUrl: BASE_URL,
    auth: "cookie",
    fetch: fetchImpl,
    createRequestId: () => REQUEST_ID,
    ...extra,
  });
}

async function catchError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected the call to throw");
}

describe("success", () => {
  it("returns typed data", async () => {
    const api = client(makeFetch(() => json(healthBody, 200)));
    const { data } = await api.GET(HEALTH_PATH);
    expect(data?.status).toBe("ok");
  });
});

describe("error parsing", () => {
  it("turns a backend error into ApiError with all fields", async () => {
    const fetchImpl = makeFetch(() => json(errorBody, 422, { "X-Request-Id": "srv-9" }));
    const error = await catchError(client(fetchImpl).GET(HEALTH_PATH));
    expect(error).toBeInstanceOf(ApiError);
    if (!(error instanceof ApiError)) return;
    expect(error.code).toBe("VALIDATION_FAILED");
    expect(error.status).toBe(422);
    expect(error.requestId).toBe("srv-9");
    expect(error.messageUz).toBe(errorBody.message_uz);
    expect(error.details).toEqual(errorBody.details);
  });

  it("falls back to the sent request id when the response has none", async () => {
    const error = await catchError(client(makeFetch(() => json(errorBody, 422))).GET(HEALTH_PATH));
    expect(error instanceof ApiError && error.requestId).toBe(REQUEST_ID);
  });

  it("picks the message by locale", async () => {
    const error = await catchError(client(makeFetch(() => json(errorBody, 422))).GET(HEALTH_PATH));
    expect(getErrorMessage(error, "ru")).toBe(errorBody.message_ru);
    expect(getErrorMessage(error, "uz")).toBe(errorBody.message_uz);
    expect(getErrorMessage(error, "en")).toBe(errorBody.message_en);
  });

  it("reports a non-standard error body as UnexpectedResponseError", async () => {
    const fetchImpl = makeFetch(() => new Response("<html>Bad gateway</html>", { status: 502 }));
    const error = await catchError(client(fetchImpl).GET(HEALTH_PATH));
    expect(error).toBeInstanceOf(UnexpectedResponseError);
    expect(error instanceof UnexpectedResponseError && error.status).toBe(502);
    expect(getErrorMessage(error, "en")).toBe(resources.en.errors.unexpected);
  });

  it("calls onUnauthorized on 401 only", async () => {
    const seen: string[] = [];
    const unauthorized = { ...errorBody, code: "SESSION_EXPIRED" };
    const onUnauthorized = (error: ApiError) => seen.push(error.code);
    await catchError(
      client(
        makeFetch(() => json(unauthorized, 401)),
        { onUnauthorized },
      ).GET(HEALTH_PATH),
    );
    await catchError(
      client(
        makeFetch(() => json(errorBody, 422)),
        { onUnauthorized },
      ).GET(HEALTH_PATH),
    );
    expect(seen).toEqual(["SESSION_EXPIRED"]);
  });
});

describe("network errors", () => {
  it("wraps a failed fetch into NetworkError with the request id", async () => {
    const fetchImpl = makeFetch(() => {
      throw new TypeError("Failed to fetch");
    });
    const error = await catchError(client(fetchImpl).GET(HEALTH_PATH));
    expect(error).toBeInstanceOf(NetworkError);
    expect(error instanceof NetworkError && error.requestId).toBe(REQUEST_ID);
    expect(getErrorMessage(error, "uz")).toBe(resources.uz.errors.network);
    expect(getErrorMessage(error, "ru")).toBe(resources.ru.errors.network);
  });

  it("uses the dictionary text for errors that are not from the client", () => {
    expect(getErrorMessage(new Error("boom"), "en")).toBe(resources.en.errors.unknown);
  });
});

describe("auth and request id", () => {
  it("cookie mode: credentials include, no Authorization", async () => {
    const fetchImpl = makeFetch(() => json(healthBody, 200));
    await client(fetchImpl).GET(HEALTH_PATH);
    const request = fetchImpl.requests[0];
    expect(request?.credentials).toBe("include");
    expect(request?.headers.has("Authorization")).toBe(false);
  });

  it("bearer mode: sends the token from getToken", async () => {
    const fetchImpl = makeFetch(() => json(healthBody, 200));
    await client(fetchImpl, { auth: { getToken: () => Promise.resolve("tok-1") } }).GET(
      HEALTH_PATH,
    );
    expect(fetchImpl.requests[0]?.headers.get("Authorization")).toBe("Bearer tok-1");
  });

  it("bearer mode: no header when there is no token", async () => {
    const fetchImpl = makeFetch(() => json(healthBody, 200));
    await client(fetchImpl, { auth: { getToken: () => null } }).GET(HEALTH_PATH);
    expect(fetchImpl.requests[0]?.headers.has("Authorization")).toBe(false);
  });

  it("adds X-Request-Id, or a custom header name", async () => {
    const fetchImpl = makeFetch(() => json(healthBody, 200));
    await client(fetchImpl).GET(HEALTH_PATH);
    await client(fetchImpl, { requestIdHeader: "X-Trace" }).GET(HEALTH_PATH);
    expect(fetchImpl.requests[0]?.headers.get("X-Request-Id")).toBe(REQUEST_ID);
    expect(fetchImpl.requests[1]?.headers.get("X-Trace")).toBe(REQUEST_ID);
  });

  it("generates a unique id by default", async () => {
    const fetchImpl = makeFetch(() => json(healthBody, 200));
    const api = createApiClient({ baseUrl: BASE_URL, auth: "cookie", fetch: fetchImpl });
    await api.GET(HEALTH_PATH);
    await api.GET(HEALTH_PATH);
    const [first, second] = fetchImpl.requests.map((request) =>
      request.headers.get("X-Request-Id"),
    );
    expect(first).toBeTruthy();
    expect(first).not.toBe(second);
  });
});

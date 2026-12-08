import { ApiError, NetworkError, UnexpectedResponseError, createApiClient } from "@pm/api-client";
import { describe, expect, it, vi } from "vitest";
import { createHttpScanApi } from "./http-scan-api";

const BASE_URL = "https://api.test";
const TASK_ID = "5d0c3a8e-1f2b-4c3d-9e4f-a1b2c3d4e5f6";
const EAN = "4006381333931";
const TIMEOUT_MS = 1000;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const errorBody = (code: string, details: Record<string, unknown> | null = null) => ({
  code,
  message_ru: code,
  message_uz: code,
  message_en: code,
  details,
});

function setup(responses: (Response | Error)[], refresh = vi.fn(() => Promise.resolve(false))) {
  const seen: Request[] = [];
  let token = "tok-1";
  const fetchImpl = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    seen.push(new Request(input, init));
    const next = responses.shift() ?? json({}, 500);
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
  };
  const client = createApiClient({
    baseUrl: BASE_URL,
    auth: { getToken: () => token },
    refreshAuth: () => {
      token = "tok-2";
      return refresh();
    },
    timeoutMs: TIMEOUT_MS,
    fetch: fetchImpl,
  });
  const api = createHttpScanApi(client);
  return { api, seen, refresh };
}

describe("HTTP API сканера (docs/scan-contract.md)", () => {
  it("GET скана с Bearer-токеном и X-Request-Id, ответ проверен схемой", async () => {
    const body = { result: "in_basket", ean: EAN, row_id: "row-1", analog: null };
    const { api, seen } = setup([json(body)]);
    await expect(api.scanBarcode(TASK_ID, EAN)).resolves.toEqual(body);
    const [request] = seen;
    expect(request?.method).toBe("GET");
    expect(request?.url).toBe(`${BASE_URL}/api/v1/app/tasks/${TASK_ID}/scan/${EAN}`);
    expect(request?.headers.get("Authorization")).toBe("Bearer tok-1");
    expect(request?.headers.get("X-Request-Id")).toBeTruthy();
  });

  it("POST привязки аналога с телом {row_id}", async () => {
    const { api, seen } = setup([json({ row_id: "row-7" })]);
    await expect(api.linkAnalog(TASK_ID, EAN, "row-7")).resolves.toEqual({ row_id: "row-7" });
    const [request] = seen;
    expect(request?.method).toBe("POST");
    expect(request?.url).toBe(`${BASE_URL}/api/v1/app/tasks/${TASK_ID}/scan/${EAN}/analog`);
    expect(request?.headers.get("Content-Type")).toBe("application/json");
    await expect(request?.json()).resolves.toEqual({ row_id: "row-7" });
  });

  it("ошибка в общем формате — ApiError с кодом и details", async () => {
    const { api } = setup([json(errorBody("TASK_NOT_LOCKED_BY_YOU", { task_id: TASK_ID }), 409)]);
    const error = await api.scanBarcode(TASK_ID, EAN).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: "TASK_NOT_LOCKED_BY_YOU", status: 409 });
  });

  it("тело не по контракту и чужая ошибка — UnexpectedResponseError", async () => {
    const { api } = setup([
      json({ result: "in_basket", ean: EAN, row_id: null, analog: null }),
      new Response("<html>", { status: 502 }),
    ]);
    await expect(api.scanBarcode(TASK_ID, EAN)).rejects.toBeInstanceOf(UnexpectedResponseError);
    await expect(api.scanBarcode(TASK_ID, EAN)).rejects.toBeInstanceOf(UnexpectedResponseError);
  });

  it("обрыв сети — NetworkError", async () => {
    const { api } = setup([new TypeError("Failed to fetch")]);
    await expect(api.scanBarcode(TASK_ID, EAN)).rejects.toBeInstanceOf(NetworkError);
  });

  it("401: тихий вход и один повтор с новым токеном", async () => {
    const body = { result: "not_found", ean: EAN, row_id: null, analog: null };
    const refresh = vi.fn(() => Promise.resolve(true));
    const { api, seen } = setup([json(errorBody("SESSION_EXPIRED"), 401), json(body)], refresh);
    await expect(api.scanBarcode(TASK_ID, EAN)).resolves.toEqual(body);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(seen[1]?.headers.get("Authorization")).toBe("Bearer tok-2");
  });
});

import { describe, expect, it } from "bun:test";
import { ApiError, createApiClient, type ApiClientOptions } from "./index";

const PATH = "/api/v1/health";
const BASE_URL = "http://api.test";
const CONCURRENT = 5;
const UNAUTHORIZED = 401;

const unauthorizedBody = {
  code: "SESSION_EXPIRED",
  message_ru: "Сессия истекла.",
  message_uz: "Sessiya tugadi.",
  message_en: "Session expired.",
  details: null,
};

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** Fake backend: 401 for any token other than `validToken`. */
function setup(extra: Partial<ApiClientOptions> & { validToken?: string } = {}) {
  let token = "old";
  const seen: (string | null)[] = [];
  const fetchImpl = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const request = new Request(input, init);
      const auth = request.headers.get("Authorization");
      seen.push(auth);
      const ok = auth === `Bearer ${extra.validToken ?? "new"}`;
      await Promise.resolve();
      return ok ? json({ status: "ok" }, 200) : json(unauthorizedBody, UNAUTHORIZED);
    },
    { preconnect: () => undefined },
  );
  const unauthorized: string[] = [];
  const state = { refreshCalls: 0 };
  const api = createApiClient({
    baseUrl: BASE_URL,
    auth: { getToken: () => token },
    fetch: fetchImpl,
    onUnauthorized: (error) => unauthorized.push(error.code),
    refreshAuth: async () => {
      state.refreshCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      token = "new";
      return true;
    },
    ...extra,
  });
  return { api, seen, unauthorized, state };
}

describe("refreshAuth", () => {
  it("retries once with the new token and skips onUnauthorized", async () => {
    const { api, seen, unauthorized, state } = setup();
    const { data } = await api.GET(PATH);
    expect(data?.status).toBe("ok");
    expect(seen).toEqual(["Bearer old", "Bearer new"]);
    expect(state.refreshCalls).toBe(1);
    expect(unauthorized).toEqual([]);
  });

  it("shares one refresh between concurrent 401s", async () => {
    const { api, seen, state } = setup();
    const results = await Promise.all(Array.from({ length: CONCURRENT }, () => api.GET(PATH)));
    expect(results.every((result) => result.data?.status === "ok")).toBe(true);
    expect(state.refreshCalls).toBe(1);
    expect(seen).toHaveLength(CONCURRENT * 2);
  });

  it("does not loop when the retry also returns 401", async () => {
    const { api, seen, unauthorized, state } = setup({ validToken: "never" });
    const error = await api.GET(PATH).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(ApiError);
    expect(seen).toHaveLength(2);
    expect(state.refreshCalls).toBe(1);
    expect(unauthorized).toEqual(["SESSION_EXPIRED"]);
  });

  it("false result: no retry, onUnauthorized fires, ApiError thrown", async () => {
    const { api, seen, unauthorized } = setup({ refreshAuth: () => Promise.resolve(false) });
    expect(await api.GET(PATH).catch((reason: unknown) => reason)).toBeInstanceOf(ApiError);
    expect(seen).toHaveLength(1);
    expect(unauthorized).toEqual(["SESSION_EXPIRED"]);
  });

  it("rejected hook behaves like false", async () => {
    const { api, seen, unauthorized } = setup({
      refreshAuth: () => Promise.reject(new Error("boom")),
    });
    expect(await api.GET(PATH).catch((reason: unknown) => reason)).toBeInstanceOf(ApiError);
    expect(seen).toHaveLength(1);
    expect(unauthorized).toEqual(["SESSION_EXPIRED"]);
  });

  it("replays the request body on retry", async () => {
    const bodies: string[] = [];
    let token = "old";
    const fetchImpl = Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const request = new Request(input, init);
        bodies.push(await request.text());
        return request.headers.get("Authorization") === "Bearer new"
          ? json({ status: "ok" }, 200)
          : json(unauthorizedBody, UNAUTHORIZED);
      },
      { preconnect: () => undefined },
    );
    const api = createApiClient({
      baseUrl: BASE_URL,
      auth: { getToken: () => token },
      fetch: fetchImpl,
      refreshAuth: () => {
        token = "new";
        return Promise.resolve(true);
      },
    });
    await api.POST("/api/v1/app/auth/telegram", { body: { init_data: "a=b" } });
    expect(bodies).toEqual(['{"init_data":"a=b"}', '{"init_data":"a=b"}']);
  });

  it("absent hook keeps the old behaviour", async () => {
    const { api, seen, unauthorized } = setup({ refreshAuth: undefined });
    expect(await api.GET(PATH).catch((reason: unknown) => reason)).toBeInstanceOf(ApiError);
    expect(seen).toHaveLength(1);
    expect(unauthorized).toEqual(["SESSION_EXPIRED"]);
  });
});

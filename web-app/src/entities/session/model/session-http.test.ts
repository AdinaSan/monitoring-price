import { createApiClient, ERROR_CODES } from "@pm/api-client";
import { describe, expect, it } from "vitest";
import { createClientAppApi } from "@/shared/api/app/app-api";
import { TEST_INIT_DATA } from "@/test/fake-app-api";
import { createSessionManager } from "./session-manager";
import { createTokenStore } from "./token-store";

const BASE_URL = "https://api.test";
const CONCURRENT_REQUESTS = 5;
const HTTP_UNAUTHORIZED = 401;

const OPERATOR = {
  id: "0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b",
  full_name: "A B",
  language: "ru",
  region: { id: "r", name_ru: "Т", name_uz: "T", name_en: "T" },
};

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const expiredBody = {
  code: ERROR_CODES.SESSION_EXPIRED,
  message_ru: "r",
  message_uz: "u",
  message_en: "e",
  details: null,
};

/** Реальный клиент + менеджер на поддельном fetch: токен `t1` протух, `t2` рабочий. */
function setup() {
  const tokens = createTokenStore();
  const counters = { logins: 0, me: 0 };
  const fetchImpl = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const request = new Request(input, init);
      await Promise.resolve();
      if (request.url.endsWith("/app/auth/telegram")) {
        counters.logins += 1;
        const token = `t${counters.logins}`;
        return json({ token, expires_at: "2027-01-01T00:00:00Z", operator: OPERATOR }, 200);
      }
      counters.me += 1;
      if (request.headers.get("Authorization") === "Bearer t1") {
        return json(expiredBody, HTTP_UNAUTHORIZED);
      }
      return json(OPERATOR, 200);
    },
    { preconnect: () => undefined },
  );
  const refresh = { current: (): Promise<boolean> => Promise.resolve(false) };
  const common = { baseUrl: BASE_URL, auth: { getToken: tokens.get }, fetch: fetchImpl };
  const api = createClientAppApi({
    login: createApiClient(common),
    secured: createApiClient({ ...common, refreshAuth: () => refresh.current() }),
  });
  const manager = createSessionManager({ api, tokens, getInitData: () => TEST_INIT_DATA });
  refresh.current = manager.refreshSession;
  return { manager, tokens, counters };
}

describe("менеджер сессии + HTTP-клиент", () => {
  it("параллельные 401 дают один повторный вход, каждый запрос повторяется один раз", async () => {
    const { manager, tokens, counters } = setup();
    await manager.start();
    const results = await Promise.all(
      Array.from({ length: CONCURRENT_REQUESTS }, () =>
        manager.saveLanguage("ru").then(() => "ok"),
      ),
    );
    expect(results).toEqual(Array.from({ length: CONCURRENT_REQUESTS }, () => "ok"));
    expect(counters.logins).toBe(2);
    expect(tokens.get()).toBe("t2");
    expect(counters.me).toBe(CONCURRENT_REQUESTS * 2);
  });
});

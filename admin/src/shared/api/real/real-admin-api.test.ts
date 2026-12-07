import { ApiError, createApiClient } from "@pm/api-client";
import { describe, expect, it, vi } from "vitest";
import { createRealAdminApi } from "./real-admin-api";

const ORIGIN = "http://localhost";
const OK = 200;
const UNAUTHORIZED = 401;

const ME = {
  id: "0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b",
  login: "d.yusupova",
  full_name: "Дилноза Юсупова",
  email: "d.yusupova@korzinka.uz",
  role: "manager",
  language: "ru",
  all_regions: false,
  regions: [],
  permissions: ["dashboard.view"],
};

function jsonResponse(body: unknown, status = OK): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function setup(respond: (request: Request) => Response) {
  const requests: Request[] = [];
  const fetchImpl = vi.fn((input: Request | URL | string) => {
    const request = input instanceof Request ? input : new Request(input);
    requests.push(request);
    return Promise.resolve(respond(request));
  });
  const onUnauthorized = vi.fn();
  const api = createRealAdminApi({
    session: createApiClient({ baseUrl: ORIGIN, auth: "cookie", fetch: fetchImpl }),
    api: createApiClient({ baseUrl: ORIGIN, auth: "cookie", fetch: fetchImpl, onUnauthorized }),
  });
  return { api, requests, onUnauthorized };
}

const UNAUTHORIZED_BODY = {
  code: "UNAUTHORIZED",
  message_ru: "Требуется вход.",
  message_uz: "Kirish talab qilinadi.",
  message_en: "Sign-in required.",
  details: null,
};

describe("реальный адаптер API админки", () => {
  it("вход: POST с телом, cookie-режим, возвращает Me", async () => {
    const { api, requests } = setup(() => jsonResponse(ME));
    const me = await api.login({ login: "d.yusupova", password: "x", remember: true });
    expect(me.login).toBe("d.yusupova");
    expect(requests[0]?.url).toBe(`${ORIGIN}/api/v1/admin/auth/login`);
    expect(requests[0]?.method).toBe("POST");
    expect(requests[0]?.credentials).toBe("include");
    expect(await requests[0]?.json()).toEqual({
      login: "d.yusupova",
      password: "x",
      remember: true,
    });
  });

  it("401 на /me — ApiError без глобального сброса сессии", async () => {
    const { api, onUnauthorized } = setup(() => jsonResponse(UNAUTHORIZED_BODY, UNAUTHORIZED));
    await expect(api.me()).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("401 на остальных запросах сообщает приложению", async () => {
    const { api, onUnauthorized } = setup(() => jsonResponse(UNAUTHORIZED_BODY, UNAUTHORIZED));
    await expect(api.listSessions()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it("завершение сеанса: id в пути, список и счётчик ответов", async () => {
    const { api, requests } = setup((request) =>
      request.method === "DELETE" && request.url.endsWith("/me/sessions")
        ? jsonResponse({ revoked_count: 2 })
        : new Response(null, { status: 204 }),
    );
    await api.revokeSession("abc");
    expect(requests[0]?.url).toBe(`${ORIGIN}/api/v1/admin/me/sessions/abc`);
    expect(await api.revokeOtherSessions()).toBe(2);
  });

  it("список сотрудников: фильтры уходят в query", async () => {
    const page = { items: [], meta: { page: 1, page_size: 20, total: 0, total_pages: 0 } };
    const { api, requests } = setup(() => jsonResponse(page));
    await api.listUsers({ role: "manager", q: "тур", page: 2 });
    const url = new URL(requests[0]?.url ?? ORIGIN);
    expect(url.searchParams.get("role")).toBe("manager");
    expect(url.searchParams.get("q")).toBe("тур");
    expect(url.searchParams.get("page")).toBe("2");
  });

  it("операторы: статусы через запятую в query, перевыпуск — POST на /invite", async () => {
    const page = { items: [], meta: { page: 1, page_size: 20, total: 0, total_pages: 0 } };
    const { api, requests } = setup(() => jsonResponse(page));
    await api.listOperators({ status: "invited,active", access: "linked", q: "90 123" });
    const url = new URL(requests[0]?.url ?? ORIGIN);
    expect(url.pathname).toBe("/api/v1/admin/operators");
    expect(url.searchParams.get("status")).toBe("invited,active");
    expect(url.searchParams.get("access")).toBe("linked");
    await api.reissueOperatorInvitation("op-1").catch(() => undefined);
    expect(requests[1]?.method).toBe("POST");
    expect(requests[1]?.url).toBe(`${ORIGIN}/api/v1/admin/operators/op-1/invite`);
  });
});

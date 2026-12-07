import { afterEach, describe, expect, it } from "vitest";
import { ERROR_CODES } from "@pm/api-client";
import {
  TEST_INIT_DATA,
  TEST_OPERATOR,
  apiError,
  networkError,
  createFakeApi,
  sessionFor,
  type FakeApiOptions,
} from "@/test/fake-app-api";
import { createSessionManager } from "./session-manager";
import { createTokenStore } from "./token-store";

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const CONCURRENT_REQUESTS = 5;

function setup(
  options: Omit<FakeApiOptions, "getToken">,
  initData: string | null = TEST_INIT_DATA,
) {
  const tokens = createTokenStore();
  const { api, calls } = createFakeApi({ ...options, getToken: tokens.get });
  const manager = createSessionManager({ api, tokens, getInitData: () => initData ?? undefined });
  return { manager, tokens, calls };
}

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe("вход при запуске", () => {
  it("входит по initData и кладёт токен в память", async () => {
    const { manager, tokens, calls } = setup({ logins: [() => sessionFor("t1")] });
    await manager.start();
    expect(manager.getState()).toEqual({ status: "authenticated", session: sessionFor("t1") });
    expect(tokens.get()).toBe("t1");
    expect(calls.logins).toBe(1);
  });

  it("двойной start (StrictMode) делает один вход", async () => {
    const { manager, calls } = setup({ logins: [() => sessionFor("t1")] });
    await Promise.all([manager.start(), manager.start()]);
    expect(calls.logins).toBe(1);
  });

  it("не пишет токен ни в localStorage, ни в sessionStorage", async () => {
    const { manager } = setup({ logins: [() => sessionFor("secret-token")] });
    await manager.start();
    await manager.run(() => Promise.resolve());
    const stored = [localStorage, sessionStorage].flatMap((storage) =>
      Object.keys(storage).map((key) => `${key}=${storage.getItem(key)}`),
    );
    expect(stored.join("|")).not.toContain("secret-token");
    expect(localStorage).toHaveLength(0);
  });
});

describe("экраны-заглушки по коду ошибки входа", () => {
  const cases = [
    {
      name: "не зарегистрирован",
      error: () => apiError(HTTP_FORBIDDEN, ERROR_CODES.OPERATOR_NOT_REGISTERED, {}),
      gate: { kind: "not-registered" },
    },
    {
      name: "доступ отключён с контактом",
      error: () =>
        apiError(HTTP_FORBIDDEN, ERROR_CODES.OPERATOR_REVOKED, {
          contact: { name: "Азиз", phone: "+998901234567" },
        }),
      gate: { kind: "revoked", contact: { name: "Азиз", phone: "+998901234567" } },
    },
    {
      name: "доступ отключён без контакта в ответе",
      error: () => apiError(HTTP_FORBIDDEN, ERROR_CODES.OPERATOR_REVOKED, {}),
      gate: { kind: "revoked", contact: null },
    },
    {
      name: "initData не принят",
      error: () =>
        apiError(HTTP_UNAUTHORIZED, ERROR_CODES.TELEGRAM_INIT_DATA_INVALID, { reason: "expired" }),
      gate: { kind: "reopen" },
    },
    {
      name: "нет связи",
      error: () => networkError(),
      gate: { kind: "network" },
    },
  ] as const;

  it.each(cases)("$name", async ({ error, gate }) => {
    const { manager, tokens } = setup({ logins: [error] });
    await manager.start();
    expect(manager.getState()).toEqual({ status: "gate", gate });
    expect(tokens.get()).toBeNull();
  });

  it("без initData сразу «откройте заново» и без запроса", async () => {
    const { manager, calls } = setup({ logins: [() => sessionFor("t1")] }, null);
    await manager.start();
    expect(manager.getState()).toEqual({ status: "gate", gate: { kind: "reopen" } });
    expect(calls.logins).toBe(0);
  });

  it("retry после обрыва связи входит заново", async () => {
    const { manager } = setup({ logins: [() => networkError(), () => sessionFor("t2")] });
    await manager.start();
    await manager.retry();
    expect(manager.getState().status).toBe("authenticated");
  });
});

describe("тихий повторный вход (refreshSession)", () => {
  it("входит заново по initData, обновляет токен и возвращает true", async () => {
    const { manager, tokens, calls } = setup({
      logins: [() => sessionFor("t1"), () => sessionFor("t2")],
    });
    await manager.start();
    await expect(manager.refreshSession()).resolves.toBe(true);
    expect(tokens.get()).toBe("t2");
    expect(calls.logins).toBe(2);
  });

  it("параллельные вызовы делят один вход", async () => {
    const { manager, calls } = setup({ logins: [() => sessionFor("t1"), () => sessionFor("t2")] });
    await manager.start();
    const results = await Promise.all(
      Array.from({ length: CONCURRENT_REQUESTS }, () => manager.refreshSession()),
    );
    expect(results.every(Boolean)).toBe(true);
    expect(calls.logins).toBe(2);
  });

  it("если initData уже не принимается — false и экран «откройте заново»", async () => {
    const { manager, tokens } = setup({
      logins: [
        () => sessionFor("t1"),
        () =>
          apiError(HTTP_UNAUTHORIZED, ERROR_CODES.TELEGRAM_INIT_DATA_INVALID, {
            reason: "expired",
          }),
      ],
    });
    await manager.start();
    await expect(manager.refreshSession()).resolves.toBe(false);
    expect(manager.getState()).toEqual({ status: "gate", gate: { kind: "reopen" } });
    expect(tokens.get()).toBeNull();
  });

  it("обрыв связи при повторном входе не выбрасывает на экран-заглушку", async () => {
    const { manager } = setup({ logins: [() => sessionFor("t1"), () => networkError()] });
    await manager.start();
    await expect(manager.refreshSession()).resolves.toBe(false);
    expect(manager.getState().status).toBe("authenticated");
  });

  it("доступ отключили посреди сессии: экран «доступ отключён»", async () => {
    const { manager } = setup({
      logins: [() => sessionFor("t1")],
      guard: () =>
        apiError(HTTP_FORBIDDEN, ERROR_CODES.OPERATOR_REVOKED, {
          contact: { name: "Азиз", phone: null },
        }),
    });
    await manager.start();
    await expect(manager.saveLanguage("en")).rejects.toBeDefined();
    expect(manager.getState()).toEqual({
      status: "gate",
      gate: { kind: "revoked", contact: { name: "Азиз", phone: null } },
    });
  });
});

describe("язык профиля", () => {
  it("saveLanguageOnce отправляет язык один раз", async () => {
    const { manager, calls } = setup({
      logins: [() => sessionFor("t1", { ...TEST_OPERATOR, language: null })],
    });
    await manager.start();
    await manager.saveLanguageOnce("ru");
    await manager.saveLanguageOnce("ru");
    expect(calls.languages).toEqual(["ru"]);
  });

  it("saveLanguage вне сессии ничего не отправляет", async () => {
    const { manager, calls } = setup({
      logins: [() => apiError(HTTP_FORBIDDEN, ERROR_CODES.OPERATOR_NOT_REGISTERED, {})],
    });
    await manager.start();
    await manager.saveLanguage("uz");
    expect(calls.languages).toEqual([]);
  });
});

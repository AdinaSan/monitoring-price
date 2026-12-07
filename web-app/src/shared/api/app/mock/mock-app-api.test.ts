import { describe, expect, it } from "vitest";
import { createSessionManager, createTokenStore } from "@/entities/session";
import { TEST_INIT_DATA } from "@/test/fake-app-api";
import { createMockAppApi } from "./mock-app-api";
import type { MockScenario } from "./scenarios";

const EXPIRE_AFTER = 2;

function build(scenario: MockScenario, expireAfter = 0) {
  const tokens = createTokenStore();
  const refresh = { current: (): Promise<boolean> => Promise.resolve(false) };
  const api = createMockAppApi({
    scenario,
    expireAfter,
    latencyMs: 0,
    getToken: tokens.get,
    refreshAuth: () => refresh.current(),
  });
  const manager = createSessionManager({ api, tokens, getInitData: () => TEST_INIT_DATA });
  refresh.current = manager.refreshSession;
  return manager;
}

describe("dev-мок API", () => {
  it.each([
    ["not-registered", "not-registered"],
    ["revoked", "revoked"],
    ["invalid", "reopen"],
    ["network-error", "network"],
  ] as const)("сценарий %s даёт экран %s", async (scenario, kind) => {
    const manager = build(scenario);
    await manager.start();
    const state = manager.getState();
    expect(state.status === "gate" && state.gate.kind).toBe(kind);
  });

  it("active-no-language отдаёт оператора без языка", async () => {
    const manager = build("active-no-language");
    await manager.start();
    const state = manager.getState();
    expect(state.status === "authenticated" && state.session.operator.language).toBeNull();
  });

  it("сессия истекает через N запросов, тихий повторный вход её восстанавливает", async () => {
    const manager = build("active", EXPIRE_AFTER);
    await manager.start();
    for (let i = 0; i < EXPIRE_AFTER + 2; i += 1) {
      await manager.saveLanguage("ru");
    }
    expect(manager.getState().status).toBe("authenticated");
  });
});

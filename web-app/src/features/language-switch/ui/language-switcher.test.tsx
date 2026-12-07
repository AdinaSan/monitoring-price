import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createSessionManager, createTokenStore } from "@/entities/session";
import { TEST_INIT_DATA, createFakeApi, sessionFor } from "@/test/fake-app-api";
import { renderWithSession } from "@/test/render-app";
import { LanguageSwitcher } from "./language-switcher";

describe("LanguageSwitcher", () => {
  it("при смене языка отправляет PUT /me/language и меняет язык интерфейса", async () => {
    const tokens = createTokenStore();
    const { api, calls } = createFakeApi({
      logins: [() => sessionFor("t1")],
      getToken: tokens.get,
    });
    const manager = createSessionManager({ api, tokens, getInitData: () => TEST_INIT_DATA });
    await manager.start();
    const { i18n } = await renderWithSession(<LanguageSwitcher />, manager);

    fireEvent.click(screen.getByRole("button", { name: "Oʻzbekcha" }));

    await waitFor(() => expect(calls.languages).toEqual(["uz"]));
    expect(i18n.language).toBe("uz");
  });

  it("вне сессии (экран-заглушка) язык меняется локально, запрос не уходит", async () => {
    const tokens = createTokenStore();
    const { api, calls } = createFakeApi({
      logins: [() => new Error("down")],
      getToken: tokens.get,
    });
    const manager = createSessionManager({ api, tokens, getInitData: () => TEST_INIT_DATA });
    await manager.start();
    await renderWithSession(<LanguageSwitcher />, manager);
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    await waitFor(() => expect(document.documentElement.lang).toBe("en"));
    expect(calls.languages).toEqual([]);
  });
});

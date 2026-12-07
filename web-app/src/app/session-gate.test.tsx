import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSessionManager, createTokenStore } from "@/entities/session";
import { ERROR_CODES } from "@pm/api-client";
import { LOCALE_STORAGE_KEY } from "@pm/i18n";
import {
  TEST_INIT_DATA,
  TEST_OPERATOR,
  apiError,
  networkError,
  createFakeApi,
  sessionFor,
  type FakeApiOptions,
} from "@/test/fake-app-api";
import { renderWithSession } from "@/test/render-app";
import type * as TelegramFacade from "@/shared/lib/telegram";

const closeMiniApp = vi.hoisted(() => vi.fn());
const telegramLanguage = vi.hoisted((): { code: string | undefined } => ({ code: "ru" }));

vi.mock("@/shared/lib/telegram", async (importOriginal) => {
  const actual = await importOriginal<typeof TelegramFacade>();
  return { ...actual, closeMiniApp, getTelegramLanguageCode: () => telegramLanguage.code };
});

import { SessionGate } from "./session-gate";

const HTTP_FORBIDDEN = 403;
const HTTP_UNAUTHORIZED = 401;

function build(options: Omit<FakeApiOptions, "getToken">) {
  const tokens = createTokenStore();
  const { api, calls } = createFakeApi({ ...options, getToken: tokens.get });
  const manager = createSessionManager({ api, tokens, getInitData: () => TEST_INIT_DATA });
  return { manager, calls };
}

async function renderGate(options: Omit<FakeApiOptions, "getToken">) {
  const built = build(options);
  const view = await renderWithSession(
    <SessionGate>
      <p>routes</p>
    </SessionGate>,
    built.manager,
  );
  return { ...built, ...view };
}

beforeEach(() => {
  localStorage.clear();
  telegramLanguage.code = "ru";
});

afterEach(() => {
  closeMiniApp.mockClear();
});

describe("SessionGate", () => {
  it("пока идёт вход, показывает загрузку, затем маршруты", async () => {
    await renderGate({ logins: [() => sessionFor("t1")] });
    expect(screen.getByLabelText("Загрузка")).toBeTruthy();
    expect(screen.queryByText("routes")).toBeNull();
    expect(await screen.findByText("routes")).toBeTruthy();
  });

  it("не зарегистрирован: приглашение в боте и кнопка закрытия Mini App", async () => {
    await renderGate({
      logins: [() => apiError(HTTP_FORBIDDEN, ERROR_CODES.OPERATOR_NOT_REGISTERED, {})],
    });
    expect(await screen.findByText(/ссылке-приглашению в боте/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Закрыть" }));
    expect(closeMiniApp).toHaveBeenCalledOnce();
  });

  it("доступ отключён: контакт и звонок через tel:", async () => {
    await renderGate({
      logins: [
        () =>
          apiError(HTTP_FORBIDDEN, ERROR_CODES.OPERATOR_REVOKED, {
            contact: { name: "Азиз Каримов", phone: "+998 90 123-45-67" },
          }),
      ],
    });
    expect(await screen.findByText("Доступ отключён")).toBeTruthy();
    expect(screen.getByText("Азиз Каримов")).toBeTruthy();
    expect(screen.getByRole("link", { name: "+998 90 123-45-67" }).getAttribute("href")).toBe(
      "tel:+998901234567",
    );
  });

  it("доступ отключён без телефона: ссылки нет", async () => {
    await renderGate({
      logins: [
        () =>
          apiError(HTTP_FORBIDDEN, ERROR_CODES.OPERATOR_REVOKED, {
            contact: { name: "Азиз Каримов", phone: null },
          }),
      ],
    });
    expect(await screen.findByText("Азиз Каримов")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("initData не принят: «Откройте Mini App заново»", async () => {
    await renderGate({
      logins: [
        () =>
          apiError(HTTP_UNAUTHORIZED, ERROR_CODES.TELEGRAM_INIT_DATA_INVALID, {
            reason: "signature",
          }),
      ],
    });
    expect(await screen.findByText("Откройте Mini App заново")).toBeTruthy();
    expect(screen.queryByText("routes")).toBeNull();
  });

  it("нет связи: «Повторить» входит заново", async () => {
    const { calls } = await renderGate({
      logins: [() => networkError(), () => sessionFor("t1")],
    });
    fireEvent.click(await screen.findByRole("button", { name: "Повторить" }));
    expect(await screen.findByText("routes")).toBeTruthy();
    expect(calls.logins).toBe(2);
  });
});

describe("язык профиля", () => {
  it("operator.language важнее сохранённого выбора и языка Telegram", async () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    telegramLanguage.code = "en";
    const { i18n } = await renderGate({
      logins: [() => sessionFor("t1", { ...TEST_OPERATOR, language: "uz" })],
    });
    await screen.findByText("routes");
    expect(i18n.language).toBe("uz");
  });

  it("language = null: интерфейс остаётся на выбранном языке и он один раз уходит на сервер", async () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    const { i18n, calls } = await renderGate({
      logins: [() => sessionFor("t1", { ...TEST_OPERATOR, language: null })],
    });
    await screen.findByText("routes");
    await waitFor(() => expect(calls.languages).toEqual(["en"]));
    expect(i18n.language).toBe("en");
    await act(async () => Promise.resolve());
    expect(calls.languages).toHaveLength(1);
  });
});

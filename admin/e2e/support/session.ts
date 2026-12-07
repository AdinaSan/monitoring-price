import { expect, type Page } from "@playwright/test";
import { MOCK_PASSWORD } from "../../src/shared/api/mock/seed";
import { createTranslator, type TestLocale } from "./i18n";

/** Учётные записи мока (`src/shared/api/mock/seed.ts`) и язык их профиля. */
export const ACCOUNTS = {
  superadmin: { login: "r.saidov", locale: "ru" },
  manager: { login: "m.tursunova", locale: "ru" },
  approver: { login: "l.nuriddinova", locale: "en" },
  /** Менеджер Ферганы: в мире мока там нет маркетов, волн он не видит. */
  fergana: { login: "b.nazarov", locale: "ru" },
} as const satisfies Record<string, { login: string; locale: TestLocale }>;

export type Account = (typeof ACCOUNTS)[keyof typeof ACCOUNTS];

/** Вход через форму (язык формы — русский по умолчанию браузера), затем интерфейс на языке профиля. */
export async function signIn(page: Page, account: Account, password = MOCK_PASSWORD) {
  const t = createTranslator("ru");
  await page.goto("/login");
  await page.getByLabel(t("common.login")).fill(account.login);
  await page.getByRole("textbox", { name: t("login.password") }).fill(password);
  await page.getByRole("button", { name: t("login.submit") }).click();
  await expect(page).not.toHaveURL(/\/login/);
  return createTranslator(account.locale);
}

import { expect, test } from "@playwright/test";
import { openAccountActions } from "./support/app";
import { createTranslator } from "./support/i18n";
import { ACCOUNTS, signIn } from "./support/session";

const ru = createTranslator("ru");

test.describe("Вход и права (AD-6.01)", () => {
  test("неверный пароль — понятная ошибка, вход не выполнен", async ({ page }) => {
    await signIn(page, ACCOUNTS.superadmin, "wrong-password").catch(() => undefined);
    await expect(page.getByText(ru("login.invalid_credentials"))).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("вход и выход суперадмина", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await openAccountActions(page, t);
    await page
      .getByRole("menuitem", { name: t("header.logout") })
      .or(page.getByRole("button", { name: t("header.logout") }))
      .first()
      .click();
    await expect(page).toHaveURL(/\/login/);
  });

  test("утверждающему недоступны настройки — экран «Нет прав доступа»", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.approver);
    await page.goto("/settings/baskets");
    await expect(page.getByText(t("no_access.title"))).toBeVisible();
  });
});

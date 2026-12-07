import { expect, test } from "@playwright/test";
import { LOCALE_OPTIONS } from "../src/shared/config/locales";
import { createTranslator } from "./support/i18n";
import { ACCOUNTS, signIn } from "./support/session";

test("язык интерфейса в профиле: RU → UZ → EN (AD-6.01)", async ({ page }) => {
  await signIn(page, ACCOUNTS.superadmin);
  for (const option of LOCALE_OPTIONS.filter((item) => item.value !== "ru")) {
    const t = createTranslator(option.value);
    await page.goto("/profile");
    await page.getByRole("radio", { name: option.ariaLabel }).click();
    await page.goto("/export");
    await expect(page.getByRole("heading", { level: 1, name: t("common.export") })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", option.value);
  }
});

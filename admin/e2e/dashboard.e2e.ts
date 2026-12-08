import { expect, test } from "@playwright/test";
import { ACCOUNTS, signIn } from "./support/session";

test.describe("Дашборд (AD-5.06)", () => {
  test("ход волны, матрица, «Требуют внимания» и снятие блокировки", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/");
    await expect(page.getByText(t("dashboard_screen.coverage_title")).first()).toBeVisible();
    await expect(page.getByText(t("dashboard_screen.matrix_title"))).toBeVisible();
    await expect(page.getByText(t("dashboard_screen.kind_not_collected")).first()).toBeVisible();

    const unlock = page.getByRole("button", { name: t("dashboard_screen.unlock"), exact: true });
    await expect(unlock).toHaveCount(2);
    await unlock.first().click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: t("dashboard_screen.unlock"), exact: true })
      .click();
    await expect(unlock).toHaveCount(1);
  });

  test("менеджер без волн в своём регионе видит «Волна ещё не началась»", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.fergana);
    await page.goto("/");
    await expect(page.getByText(t("dashboard_screen.empty_title")).first()).toBeVisible();
  });
});

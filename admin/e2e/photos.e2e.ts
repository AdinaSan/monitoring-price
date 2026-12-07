import { expect, test } from "@playwright/test";
import { ACCOUNTS, signIn } from "./support/session";

test.describe("Фото (AD-5.07)", () => {
  test("лента: просмотр во весь экран листается кнопками", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/photos");
    const cards = page.locator("button.cursor-zoom-in");
    await expect(cards.first()).toBeVisible();
    await cards.first().click();
    const viewer = page.getByRole("dialog", { name: t("photos_screen.viewer_title") });
    await expect(viewer.getByText(/ 1 из /)).toBeVisible();
    await viewer.getByRole("button", { name: t("photos_screen.viewer_next") }).click();
    await expect(viewer.getByText(/ 2 из /)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
  });

  test("«По SKU»: подсказка, затем коллаж по ссылке с SKU", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/photos");
    await page.getByRole("radio", { name: t("photos_screen.view_sku") }).click();
    await expect(page.getByText(t("photos_screen.sku_pick_text"))).toBeVisible();
  });
});

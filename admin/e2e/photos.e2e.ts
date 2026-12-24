import { expect, test } from "@playwright/test";
import { pick } from "./support/pick";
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

  test("фильтры: маркет ждёт сбора, оператор из «Фильтров» виден меткой", async ({
    page,
    isMobile,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/photos");
    await expect(page.getByText(t("photos_screen.filter_store_blocked"))).toBeVisible();
    await page.getByRole("button", { name: t("filters.open"), exact: true }).click();
    await pick(page, t("photos_screen.filter_operator"), "Тимур Каюмов");
    if (isMobile) await page.getByRole("button", { name: t("filters.done"), exact: true }).click();
    await expect(page).toHaveURL(/operator=/);
    await page.getByRole("button", { name: t("filters.remove", { name: "Тимур Каюмов" }) }).click();
    await expect(page).not.toHaveURL(/operator=/);
  });

  test("«Один товар»: подсказка, выбор товара, фото рядом", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/photos");
    await page.getByRole("radio", { name: t("photos_screen.view_sku") }).click();
    await expect(page.getByText(t("photos_screen.sku_pick_text"))).toBeVisible();
    await pick(page, t("photos_screen.filter_sku"), "Кефир 2,5% 900 мл");
    await expect(page.getByRole("heading", { name: "Кефир 2,5% 900 мл" })).toBeVisible();
  });

  test("из просмотра фото — в профиль оператора и в карточку товара", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/photos");
    const viewer = page.getByRole("dialog", { name: t("photos_screen.viewer_title") });
    await page.locator("button.cursor-zoom-in").first().click();
    const sku = viewer
      .getByRole("region", { name: t("photos_screen.viewer_rows") })
      .getByRole("link")
      .first();
    await sku.click();
    await expect(page).toHaveURL(/\/settings\/skus\?.*sku=/);
    await expect(page.getByRole("dialog", { name: t("catalog.edit_title") })).toBeVisible();

    await page.goto("/photos");
    await page.locator("button.cursor-zoom-in").first().click();
    await viewer.locator('a[href^="/operators/"]').click();
    await expect(page).toHaveURL(/\/operators\/[\w-]+/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});

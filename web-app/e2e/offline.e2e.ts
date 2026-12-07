import { expect, test } from "@playwright/test";
import {
  openActiveList,
  priceRegExp,
  saveStatus,
  shelfPriceInput,
  skuRowLocator,
  t,
} from "./support/app";
import { notMarkedRow, previousPrice } from "./support/mock-data";

const OFFLINE_PRICE = previousPrice(notMarkedRow) + 700;

test.describe("Без связи", () => {
  test("цена сохраняется на телефоне и уходит на сервер, когда связь вернулась", async ({
    page,
    context,
  }) => {
    await openActiveList(page);
    const search = page.getByRole("searchbox", { name: t("common.search") });
    await search.fill(notMarkedRow.sku.code);
    const row = skuRowLocator(page, notMarkedRow);
    await expect(row).toHaveCount(1);
    await row.getByRole("link").click();
    await expect(
      page.getByRole("heading", { name: notMarkedRow.sku.name, level: 1 }),
    ).toBeVisible();

    await context.setOffline(true);
    await shelfPriceInput(page).fill(String(OFFLINE_PRICE));
    await shelfPriceInput(page).blur();
    await expect(saveStatus(page)).toHaveText(t("app.offline.saved_on_phone"));

    // Список без связи: плашка «Нет связи» и число неотправленных правок.
    await page.goBack();
    const banner = page.getByText(t("offline.offline"));
    await expect(banner).toBeVisible();
    await expect(page.getByText(t("app.offline.pending", { count: 1 }))).toBeVisible();
    await expect(row).toContainText(priceRegExp(OFFLINE_PRICE));

    await context.setOffline(false);
    await expect(banner).toBeHidden();
    await expect(page.getByText(t("app.offline.pending", { count: 1 }))).toBeHidden();
    await expect(row).toContainText(priceRegExp(OFFLINE_PRICE));
  });
});

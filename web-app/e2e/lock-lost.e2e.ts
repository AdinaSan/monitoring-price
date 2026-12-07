import { expect, test } from "@playwright/test";
import { openCard, shelfPriceInput, t } from "./support/app";
import { notMarkedRow, previousPrice } from "./support/mock-data";

// Проект `lock-lost`: dev-сервер с VITE_API_MOCK_COLLECTION_SCENARIO=lock-lost — первое сохранение
// отвечает 409 TASK_NOT_LOCKED_BY_YOU.
test("блокировка истекла: экран «Блокировка истекла», «Занять маркет снова» возвращает к списку", async ({
  page,
}) => {
  await openCard(page, notMarkedRow);
  await shelfPriceInput(page).fill(String(previousPrice(notMarkedRow)));
  await shelfPriceInput(page).blur();

  await expect(page.getByText(t("app.lock_lost.title"))).toBeVisible();
  await expect(page.getByText(t("app.lock_lost.text"))).toBeVisible();

  await page.getByRole("button", { name: t("app.lock_lost.retake") }).click();
  await expect(page.locator('[data-slot="sku-row"]').first()).toBeVisible();
});

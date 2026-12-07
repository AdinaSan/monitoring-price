import { expect, test } from "@playwright/test";
import { ACCOUNTS, signIn } from "./support/session";

/** Мок собирает файл ~2 с, история опрашивается раз в 3 с. */
const BUILD_TIMEOUT_MS = 15_000;

test("выгрузка xlsx: очередь → готово → скачивание (AD-6.01)", async ({ page }) => {
  const t = await signIn(page, ACCOUNTS.superadmin);
  await page.goto("/export");
  const ready = page.getByText(t("export_screen.status_completed"), { exact: true });
  await expect(ready.first()).toBeVisible();
  const readyBefore = await ready.count();

  await page.getByRole("button", { name: t("export_screen.generate") }).click();
  await expect(page.getByText(t("export_screen.queued"))).toBeVisible();
  await expect(page.getByText(t("export_screen.status_queued"), { exact: true })).toBeVisible();
  await expect(ready).toHaveCount(readyBefore + 1, { timeout: BUILD_TIMEOUT_MS });

  // История — новые первыми: первая «Скачать» относится к только что собранному файлу.
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: t("export_screen.download") })
    .first()
    .click();
  expect((await download).suggestedFilename()).toMatch(/\.xlsx$/);
});

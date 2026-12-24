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

test("нет утверждённых маркетов: почему нельзя выгрузить, черновик в одно нажатие и ссылка в «Проверку»", async ({
  page,
  isMobile,
}) => {
  const t = await signIn(page, ACCOUNTS.superadmin);
  await page.goto("/export");
  const generate = page.getByRole("button", { name: t("export_screen.generate") });
  await expect(page.getByText(t("export_screen.ready_approved"))).toBeVisible();
  await expect(generate).toBeEnabled();

  const prices = page.getByRole("button", { name: new RegExp(t("export_screen.step_prices")) });
  await prices.click();
  // Такая же подпись у региона в шапке — берём поле формы.
  await page
    .getByRole("main")
    .getByRole(isMobile ? "button" : "combobox", {
      name: new RegExp(`^${t("export_screen.region")}`),
    })
    .click();
  const tashkent = { name: "г. Ташкент", exact: true };
  await page.getByRole("option", tashkent).or(page.getByRole("radio", tashkent)).click();
  await expect(generate).toBeDisabled();
  await expect(page.getByText(t("export_screen.empty_approved"))).toBeVisible();

  await page.getByRole("button", { name: t("export_screen.take_draft") }).click();
  await expect(generate).toBeEnabled();
  await expect(page.getByRole("radio", { name: t("export_screen.scope_draft") })).toBeChecked();
  await page.getByRole("radio", { name: t("export_screen.scope_approved") }).click();
  await page.getByRole("link", { name: t("export_screen.open_review") }).click();
  await expect(page).toHaveURL(/\/review\?.*wave=/);
});

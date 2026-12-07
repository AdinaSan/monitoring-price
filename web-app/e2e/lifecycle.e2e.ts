import { expect, test } from "@playwright/test";
import { openActiveList, t, taskCard } from "./support/app";
import { ACTIVE_TASK_ID, activeRows } from "./support/mock-data";

const MARKED_AT_START = 38;

test.describe("Завершение сбора", () => {
  test("«Завершить» показывает сводку, маркет освобождён", async ({ page }) => {
    await openActiveList(page);
    await page.getByRole("button", { name: t("common.finish"), exact: true }).click();

    const sheet = page.getByRole("alertdialog");
    await expect(sheet.getByText(t("app.finish.title"))).toBeVisible();
    await expect(sheet).toContainText(
      t("common.progress", { done: MARKED_AT_START, total: activeRows.length }),
    );
    await sheet.getByRole("button", { name: t("app.finish.confirm") }).click();

    await expect(
      page.getByRole("heading", { name: t("app.summary.title"), level: 1 }),
    ).toBeVisible();
    await expect(page.getByText(t("app.summary.released_title"))).toBeVisible();
    await expect(
      page.getByText(t("common.progress", { done: MARKED_AT_START, total: activeRows.length })),
    ).toBeVisible();

    await page.getByRole("link", { name: t("app.states.to_tasks") }).click();
    await expect(
      page.getByRole("heading", { name: t("app.screens.tasks"), level: 1 }),
    ).toBeVisible();
    await expect(taskCard(page, ACTIVE_TASK_ID)).toContainText(t("market_status.collected"));
  });

  test("«Освободить маркет» возвращает к заданиям", async ({ page }) => {
    await openActiveList(page);
    await page.getByRole("button", { name: t("app.collect.actions") }).click();
    await page.getByRole("button", { name: t("common.release"), exact: true }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: t("common.release"), exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: t("app.screens.tasks"), level: 1 }),
    ).toBeVisible();
  });
});

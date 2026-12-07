import { expect, test, type Page } from "@playwright/test";
import { LANGUAGE_OPTIONS } from "../src/features/language-switch/model/language-options";
import { openTasks, t, taskCard } from "./support/app";
import { createTranslator } from "./support/i18n";
import { ACTIVE_TASK_ID } from "./support/mock-data";

function languageButton(page: Page, value: "ru" | "uz" | "en") {
  const option = LANGUAGE_OPTIONS.find((item) => item.value === value);
  return page.getByRole("button", { name: option?.ariaLabel, exact: true });
}

test("переключатель языка меняет тексты экранов RU → UZ → EN → RU", async ({ page }) => {
  await openTasks(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");

  for (const locale of ["uz", "en", "ru"] as const) {
    const tr = createTranslator(locale);
    await languageButton(page, locale).click();
    await expect(
      page.getByRole("heading", { name: tr("app.screens.tasks"), level: 1 }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: tr("app.tasks.assigned") })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(languageButton(page, locale)).toHaveAttribute("aria-pressed", "true");
  }
});

test("язык сохраняется при переходе на список SKU", async ({ page }) => {
  const uz = createTranslator("uz");
  await openTasks(page);
  await languageButton(page, "uz").click();
  await expect(taskCard(page, ACTIVE_TASK_ID)).toContainText(uz("app.tasks.continue"));
  await taskCard(page, ACTIVE_TASK_ID).click();
  await expect(page.getByRole("searchbox", { name: uz("common.search") })).toBeVisible();
  await expect(page.getByRole("button", { name: uz("common.finish"), exact: true })).toBeVisible();
  expect(uz("common.finish")).not.toBe(t("common.finish"));
});

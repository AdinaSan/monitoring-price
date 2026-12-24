import { test, type Page } from "@playwright/test";

/**
 * Выбор в ResponsiveSelect: на десктопе — combobox и option, на телефоне — шторка с радио
 * (короткий список) или с поиском и option (длинный список).
 */
export async function pick(page: Page, title: string, option: string | RegExp) {
  const mobile = test.info().project.name === "mobile";
  await page.getByRole(mobile ? "button" : "combobox", { name: new RegExp(`^${title}`) }).click();
  const choice = { name: option, exact: true };
  await page.getByRole("option", choice).or(page.getByRole("radio", choice)).first().click();
}

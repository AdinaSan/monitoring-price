import { expect, type Page } from "@playwright/test";
import type { TFunction } from "i18next";

/** Раскрывает «Графики и виджеты» на дашборде (по умолчанию секция свёрнута) и ждёт матрицу. */
export async function openAnalytics(page: Page, t: TFunction) {
  await page.getByRole("button", { name: t("dashboard_screen.analytics_title") }).click();
  await expect(page.getByText(t("dashboard_screen.matrix_title"), { exact: true })).toBeVisible();
}

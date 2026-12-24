import { expect, test } from "@playwright/test";
import { basketImportPath, ROUTES } from "../src/shared/config/routes";
import { seedId } from "../src/shared/api/mock/common";
import { ACCOUNTS, signIn } from "./support/session";

/** Экраны загрузки xlsx и имя шаблона, который отдаёт каждый (как в `Content-Disposition` бэкенда). */
/** Корзина KVI сида мока (`src/test/basket-ids.ts`). */
const KVI_ID = seedId(31, 1);
const IMPORT_PAGES = [
  { path: ROUTES.settingsSkusImport, file: "sku-import-template.xlsx" },
  { path: basketImportPath(KVI_ID), file: "basket-version-template.xlsx" },
  { path: ROUTES.settingsCompetitorsImport, file: "competitors-template.xlsx" },
  { path: ROUTES.indexesHistoryImport, file: "history-wave-template.xlsx" },
] as const;
const NARROW = { width: 360, height: 800 } as const;
/** Погрешность округления субпикселей. */
const TOLERANCE_PX = 1;

test.describe("Шаблон xlsx на каждом экране загрузки", () => {
  for (const item of IMPORT_PAGES) {
    test(`${item.path}: «Какой файл нужен» и скачивание шаблона`, async ({ page }) => {
      const t = await signIn(page, ACCOUNTS.superadmin);
      await page.goto(item.path);
      const guide = page.getByTestId("import-file-guide");
      await expect(
        guide.getByRole("heading", { name: t("xlsx_import.guide_title") }),
      ).toBeVisible();
      await expect(guide.getByRole("list", { name: t("xlsx_import.guide_columns") })).toBeVisible();
      const download = page.waitForEvent("download");
      await guide.getByRole("button", { name: t("xlsx_import.template") }).click();
      expect((await download).suggestedFilename()).toBe(item.file);
    });
  }

  test("360 px: блок с колонками и кнопкой не вылезает за экран", async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "ширина задаётся в тесте");
    await page.setViewportSize(NARROW);
    const t = await signIn(page, ACCOUNTS.superadmin);
    for (const item of IMPORT_PAGES) {
      await page.goto(item.path);
      const guide = page.getByTestId("import-file-guide");
      await expect(guide.getByRole("button", { name: t("xlsx_import.template") })).toBeVisible();
      const overflow = await guide.evaluate((element, viewport) => {
        const right = Math.max(
          element.getBoundingClientRect().right,
          ...[...element.querySelectorAll("*")].map((child) => child.getBoundingClientRect().right),
        );
        return {
          right: right - viewport,
          page: document.documentElement.scrollWidth - viewport,
        };
      }, NARROW.width);
      expect(overflow.right).toBeLessThanOrEqual(TOLERANCE_PX);
      expect(overflow.page).toBeLessThanOrEqual(TOLERANCE_PX);
    }
  });
});

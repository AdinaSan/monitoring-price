import { expect, test } from "@playwright/test";
import { cardUrl, listUrl } from "./support/app";
import { ACTIVE_TASK_ID, REWORK_TASK_ID, notMarkedRow } from "./support/mock-data";
import { TOLERANCE_PX, overflowOf } from "./support/overflow";

/**
 * Адаптивность Mini App (CMN-6.07): телефоны 360 и 390 px, планшет 768 px и окно Telegram Desktop
 * 1024 px — ни один экран не даёт горизонтальной прокрутки и не вылезает за край.
 */
const WIDTHS = [360, 390, 768, 1024] as const;
const HEIGHT = 780;
const SCREENS = [
  "/",
  listUrl(ACTIVE_TASK_ID),
  cardUrl(ACTIVE_TASK_ID, notMarkedRow),
  `/tasks/${ACTIVE_TASK_ID}/photos`,
  `/tasks/${ACTIVE_TASK_ID}/scan`,
  // Без захвата маркета ведёт на «Блокировка истекла» — тоже экран Mini App.
  listUrl(REWORK_TASK_ID),
] as const;

for (const width of WIDTHS) {
  test(`${String(width)} px: экраны без горизонтальной прокрутки`, async ({ page }) => {
    await page.setViewportSize({ width, height: HEIGHT });
    const problems: string[] = [];
    for (const path of SCREENS) {
      await page.goto(path);
      await expect(page.getByRole("main").first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      const { pageOverflow, offenders } = await overflowOf(page);
      if (pageOverflow > TOLERANCE_PX || offenders.length > 0) {
        problems.push(`${path}: +${String(pageOverflow)}px; ${offenders.join("; ")}`);
      }
    }
    expect(problems).toEqual([]);
  });
}

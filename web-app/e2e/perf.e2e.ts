import { expect, test, type Page } from "@playwright/test";
import {
  listUrl,
  openCard,
  openTasks,
  saveStatus,
  shelfPriceInput,
  t,
  taskCard,
} from "./support/app";
import { throttleToMidRangePhone } from "./support/throttle";
import { ACTIVE_TASK_ID, notMarkedRow, previousPrice } from "./support/mock-data";

// Проект `perf`: боевая сборка (минификация, экраны отдельными чанками) с dev-моком API —
// замеры не зависят от того, как dev-сервер отдаёт сотни модулей. Задержка ответов мока — 120 мс.
// Цели WA-6.02 (ТЗ): список SKU ≤ 2 с, сохранение строки ≤ 1 с.
const LIST_RENDER_BUDGET_MS = 2000;
const ROW_SAVE_BUDGET_MS = 1000;
const FIRST_SCREEN_BUDGET_MS = 2000;

const skuRows = (page: Page) => page.locator('[data-slot="sku-row"]');

function report(name: string, ms: number): void {
  console.log(`[perf] ${name}: ${Math.round(ms)} мс`);
}

test.describe("Производительность (мобильный профиль, боевая сборка)", () => {
  test.beforeEach(async ({ page }) => {
    await throttleToMidRangePhone(page);
  });

  test("«Мои задания» показываются ≤ 2 с с холодного старта", async ({ page }) => {
    const start = Date.now();
    await openTasks(page);
    await expect(taskCard(page, ACTIVE_TASK_ID)).toBeVisible();
    const elapsed = Date.now() - start;
    report("холодный старт → задания", elapsed);
    expect(elapsed).toBeLessThan(FIRST_SCREEN_BUDGET_MS);
  });

  test("список SKU: переход с «Моих заданий» ≤ 2 с", async ({ page }) => {
    await openTasks(page);
    const start = Date.now();
    await taskCard(page, ACTIVE_TASK_ID).click();
    await expect(skuRows(page).first()).toBeVisible();
    const elapsed = Date.now() - start;
    report("задания → список SKU", elapsed);
    expect(elapsed).toBeLessThan(LIST_RENDER_BUDGET_MS);
  });

  test("список SKU: открытие по ссылке (холодный старт) ≤ 2 с", async ({ page }) => {
    const start = Date.now();
    await page.goto(listUrl(ACTIVE_TASK_ID));
    await expect(skuRows(page).first()).toBeVisible();
    const elapsed = Date.now() - start;
    report("холодный старт → список SKU", elapsed);
    expect(elapsed).toBeLessThan(LIST_RENDER_BUDGET_MS);
  });

  test("список SKU: поиск перерисовывает список ≤ 1 с", async ({ page }) => {
    await page.goto(listUrl(ACTIVE_TASK_ID));
    await expect(skuRows(page).first()).toBeVisible();
    const start = Date.now();
    await page.getByRole("searchbox", { name: t("common.search") }).fill(notMarkedRow.sku.code);
    await expect(skuRows(page)).toHaveCount(1);
    const elapsed = Date.now() - start;
    report("поиск по SAP-коду", elapsed);
    expect(elapsed).toBeLessThan(ROW_SAVE_BUDGET_MS);
  });

  test("строка: от ухода из поля цены до «Сохранено» ≤ 1 с", async ({ page }) => {
    await openCard(page, notMarkedRow);
    const input = shelfPriceInput(page);
    await input.fill(String(previousPrice(notMarkedRow)));

    // Наблюдатель в странице: от `focusout` до возврата подписи «Сохранено» после «Сохраняем…».
    const timing = await page.evaluateHandle(
      ({ saving, saved, selector }) => {
        const result = new Promise<number>((resolve) => {
          let start = 0;
          let sawSaving = false;
          document.addEventListener("focusout", () => (start = performance.now()), {
            once: true,
            capture: true,
          });
          const observer = new MutationObserver(() => {
            const text = document.querySelector(selector)?.textContent ?? "";
            if (start === 0) return;
            if (text.includes(saving)) sawSaving = true;
            if (sawSaving && text.includes(saved)) {
              observer.disconnect();
              resolve(performance.now() - start);
            }
          });
          observer.observe(document.body, { subtree: true, childList: true, characterData: true });
        });
        return { result };
      },
      {
        saving: t("app.card.saving"),
        saved: t("offline.autosaved"),
        selector: '[data-slot="action-bar"] [role="status"]',
      },
    );
    await input.blur();
    const elapsed = await timing.evaluate((handle) => handle.result);
    await expect(saveStatus(page)).toHaveText(t("offline.autosaved"));
    report("ввод цены → «Сохранено»", elapsed);
    expect(elapsed).toBeLessThan(ROW_SAVE_BUDGET_MS);
  });
});

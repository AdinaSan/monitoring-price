import type { Page } from "@playwright/test";
import { SCENARIO_STORAGE_KEY } from "../../src/shared/api/mock/scenarios";

/** Состояние мока, которого нет в обычных данных: первый сбор или сборов не было. */
export async function setScenario(page: Page, scenario: "first" | "none") {
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [
    SCENARIO_STORAGE_KEY,
    scenario,
  ] as const);
}

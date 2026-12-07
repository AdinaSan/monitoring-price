import { expect, type Locator, type Page } from "@playwright/test";
import type { AppRow } from "../../src/shared/api/contracts/collection";
import { createTranslator } from "./i18n";
import { ACTIVE_TASK_ID, storeNameOf } from "./mock-data";

/** Русский переводчик: язык интерфейса по умолчанию (Telegram-мок и профиль без языка). */
export const t = createTranslator("ru");

const THOUSANDS_GROUP = /\B(?=(\d{3})+$)/g;

/** Цена в сумах как её показывает интерфейс: разряды разделены пробелом (обычным или неразрывным). */
export function priceRegExp(amount: number): RegExp {
  return new RegExp(String(amount).replace(THOUSANDS_GROUP, "[\\s\\u00a0\\u202f]"));
}

export function cardUrl(taskId: string, row: AppRow): string {
  return `/tasks/${taskId}/skus/${row.id}`;
}

export function listUrl(taskId: string): string {
  return `/tasks/${taskId}/skus`;
}

export function taskCard(page: Page, taskId: string): Locator {
  return page.locator('[data-slot="task-card"]').filter({ hasText: storeNameOf(taskId) });
}

export function skuRowLocator(page: Page, row: AppRow): Locator {
  return page.locator('[data-slot="sku-row"]').filter({ hasText: row.sku.name });
}

/** «Мои задания» после запуска приложения (корень ведёт на список заданий). */
export async function openTasks(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: t("app.screens.tasks"), level: 1 })).toBeVisible();
}

/** Список SKU активного маркета: «Продолжить» на карточке задания. */
export async function openActiveList(page: Page): Promise<void> {
  await openTasks(page);
  await taskCard(page, ACTIVE_TASK_ID).click();
  await expect(page.locator('[data-slot="sku-row"]').first()).toBeVisible();
}

/** Карточка строки открывается прямой ссылкой: активный маркет и так за оператором. */
export async function openCard(page: Page, row: AppRow): Promise<void> {
  await page.goto(cardUrl(ACTIVE_TASK_ID, row));
  await expect(page.getByRole("heading", { name: row.sku.name, level: 1 })).toBeVisible();
}

export function shelfPriceInput(page: Page): Locator {
  return page.getByRole("textbox", { name: t("sku.shelf") });
}

export function saveStatus(page: Page): Locator {
  return page.locator('[data-slot="action-bar"] [role="status"]');
}

/** Сегмент фильтра списка («Все», «Не отмечено», …): подпись начинается с названия, дальше счётчик. */
export function filterSegment(page: Page, label: string): Locator {
  return page.getByRole("radio", { name: new RegExp(`^${label}`) });
}

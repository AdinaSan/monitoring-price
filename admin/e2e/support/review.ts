import { expect, type Page } from "@playwright/test";
import type { TFunction } from "i18next";

/** Маркеты мока «Проверки» (`src/shared/api/mock/review-seed.ts`). */
export const REVIEW_MARKET = {
  /** 2 замечания, остальные без них, неотмеченных нет. */
  remarks: "Сеть Б · Сиаб",
  /** Как у заказчика: 1 замечание, 22 без замечаний, 78 не отмечены. */
  unfinished: "Makro · Алмазар",
  /** Все строки проверены: можно передать или утвердить. */
  ready: "Havas · Яшнабад",
  /** Передан и ждёт утверждения. */
  sent: "Havas · Сергели",
  approved: "Makro · Самарканд центр",
} as const;

export type ReviewStepKey = "remarks" | "clean" | "result";

/** Группы, свёрнутые по умолчанию: маркет может быть в любой из них. */
const GROUPS = ["to_review", "to_approve", "at_operator", "done"] as const;

/** Открывает маркет из списка «Проверки»; на телефоне список — отдельный экран. */
export async function openReviewMarket(page: Page, t: TFunction, name: string) {
  await page.goto("/review");
  const list = page.getByRole("navigation", { name: t("review_screen.markets") });
  await expect(list).toBeVisible();
  const market = list.getByRole("button", { name: new RegExp(`^${name}`) });
  for (const group of GROUPS) {
    if ((await market.count()) > 0) break;
    const trigger = list.getByRole("button", {
      name: new RegExp(`^${t(`review_screen.group_${group}`)}`),
      expanded: false,
    });
    if ((await trigger.count()) > 0) await trigger.click();
  }
  await market.click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await expect(reviewSteps(page, t)).toBeVisible();
}

export function reviewSteps(page: Page, t: TFunction) {
  return page.getByRole("navigation", { name: t("review_steps.steps_label") });
}

export function reviewStep(page: Page, t: TFunction, step: ReviewStepKey) {
  return reviewSteps(page, t).getByRole("button", {
    name: new RegExp(t(`review_steps.step_${step}`)),
  });
}

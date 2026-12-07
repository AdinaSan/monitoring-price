import type { Page } from "@playwright/test";
import type { TFunction } from "i18next";

/** Ширина, с которой в шапке полная полоса (брейкпоинт `xl`), уже — меню-«бургер». */
const FULL_HEADER_MIN_WIDTH = 1280;

export function isNarrow(page: Page): boolean {
  return (page.viewportSize()?.width ?? FULL_HEADER_MIN_WIDTH) < FULL_HEADER_MIN_WIDTH;
}

/** Действия аккаунта: на широком экране — меню «Аккаунт», на узком — шторка меню. */
export async function openAccountActions(page: Page, t: TFunction): Promise<void> {
  const trigger = isNarrow(page)
    ? page.getByRole("button", { name: t("header.open_menu") })
    : page.getByRole("button", { name: t("header.account") });
  await trigger.click();
}

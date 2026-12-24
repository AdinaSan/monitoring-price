import { expect, test } from "@playwright/test";
import { ACCOUNTS, signIn } from "./support/session";

/** Раздел с меню на десктопе открывает свою первую страницу, а не пустой экран (регион дописывается в адрес). */
const SECTIONS = [
  { address: "/help", firstPage: /\/help\/start\?region=/ },
  { address: "/settings", firstPage: /\/settings\/[a-z]+\?region=/ },
] as const;

for (const { address, firstPage } of SECTIONS) {
  test(`${address}: по адресу без региона открывается первая страница`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "на телефоне раздел открывается списком");
    await signIn(page, ACCOUNTS.superadmin);
    await page.goto(address);
    await expect(page).toHaveURL(firstPage);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
}

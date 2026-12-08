/**
 * Скриншоты Mini App для статьи «Инструкция оператору» (раздел «Обучение» админки).
 * Нужен запущенный Mini App на моках: VITE_API_MOCK=true bun run --cwd web-app dev --port 5174.
 * Запуск из admin/: node scripts/help-screenshots.mjs public/help/img
 */
import { chromium } from "@playwright/test";
const OUT = process.argv[2];
const BASE = "http://localhost:5174";
const L = {
  ru: { rework: "На доработке", go: "Освободить и перейти", name: "Русский", analog: "Аналог", promo: "Акция на ценнике", finish: "Завершить" },
  uz: { rework: "Qayta işlaşda", go: "Böşatiş va ötiş", name: "Özbekça", analog: "Analog", promo: "Yorliqda aksiya bor", finish: "Yakunlaş" },
  en: { rework: "Needs rework", go: "Release and switch", name: "English", analog: "Substitute", promo: "Promo on the tag", finish: "Finish" },
};
const browser = await chromium.launch();
for (const lang of Object.keys(L)) {
  const t = L[lang];
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.addInitScript(() => {
    const style = document.createElement("style");
    style.textContent = "devframes-dock-embedded, [data-sonner-toaster] { display: none !important; }";
    document.addEventListener("DOMContentLoaded", () => document.head.append(style));
  });
  const shot = async (name) => {
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/${lang}/operator-${name}.jpg`, type: "jpeg", quality: 82 });
  };
  const rows = () => page.locator('[data-slot="sku-row"]');
  const back = async () => { await page.goBack(); await page.waitForTimeout(400); };
  await page.goto(BASE + "/");
  await page.getByRole("heading", { level: 1 }).waitFor();
  const lb = page.locator("[role=group] button", { hasText: t.name });
  if ((await lb.first().getAttribute("aria-pressed")) !== "true") { await lb.first().click(); await page.waitForTimeout(600); }
  await shot("1-tasks");
  await page.locator('[data-slot="task-card"]').first().click();
  await rows().first().waitFor();
  await shot("2-list");
  await rows().nth(0).click();
  await page.getByRole("heading", { level: 1 }).waitFor();
  await shot("3-card");
  await page.getByRole("radio", { name: t.analog, exact: true }).click();
  await page.waitForTimeout(400);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("4-analog");
  await back();
  await rows().nth(2).click();
  await page.getByRole("heading", { level: 1 }).waitFor();
  const promo = page.getByText(t.promo, { exact: true }).first();
  await promo.scrollIntoViewIfNeeded();
  const top = await promo.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  await promo.click();
  await page.waitForTimeout(500);
  await page.evaluate((y) => window.scrollTo(0, Math.max(0, y - 140)), top);
  await shot("5-promo");
  await back();
  await rows().nth(1).click();
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("6-warning");
  await back();
  await page.getByRole("button", { name: t.finish, exact: true }).first().click();
  await page.waitForTimeout(600);
  await shot("7-finish");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  for (let i = 0; i < 4 && (await page.locator('[data-slot="task-card"]').count()) === 0; i++) await back();
  await page.locator('[data-slot="task-card"]').nth(1).click();
  const go = page.getByRole("button", { name: t.go, exact: true });
  await go.waitFor({ timeout: 3000 }).then(() => go.click(), () => undefined);
  await rows().first().waitFor();
  await page.getByRole("radio", { name: new RegExp(`^${t.rework}`) }).click();
  await page.waitForTimeout(400);
  await rows().first().click();
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("8-rework");
  console.log(lang, "ok");
  await page.close();
}
await browser.close();

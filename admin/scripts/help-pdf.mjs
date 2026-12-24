/**
 * PDF статей раздела «Обучение» для скачивания и пересылки: каждая статья печатается из админки
 * (те же текст и скриншоты, без шапки и меню) на трёх языках → public/help/pdf/<язык>/<статья>.pdf.
 * Нужна админка на моках: VITE_API_MOCK=true bun run --cwd admin dev --port 5173.
 * Запуск из admin/: node scripts/help-pdf.mjs   (адрес — HELP_BASE_URL, по умолчанию http://localhost:5173)
 */
import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const BASE = process.env.HELP_BASE_URL ?? "http://localhost:5173";
const CONTENT = "src/pages/help/content";
const OUT = "public/help/pdf";
const LOCALES = ["ru", "uz", "en"];
const LOCALE_STORAGE_KEY = "pm-admin-locale";
/** Демо-учётка мока (src/shared/api/mock/seed.ts), только для локальной сборки PDF. */
const MOCK_LOGIN = "r.saidov";
const MOCK_PASSWORD = "Korzinka-2026";
const FOOTER = {
  ru: "Мониторинг цен Korzinka",
  uz: "Korzinka narxlar monitoringi",
  en: "Korzinka price monitoring",
};

const slugs = readdirSync(join(CONTENT, "ru"))
  .filter((file) => file.endsWith(".md"))
  .map((file) => file.replace(/\.md$/, ""));

const browser = await chromium.launch();
for (const locale of LOCALES) {
  mkdirSync(join(OUT, locale), { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1100, height: 1400 } });
  await context.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [LOCALE_STORAGE_KEY, locale],
  );
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  await page.getByRole("textbox").first().fill(MOCK_LOGIN);
  await page.locator('input[type="password"]').fill(MOCK_PASSWORD);
  await page.keyboard.press("Enter");
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  for (const slug of slugs) {
    await page.goto(`${BASE}/help/${slug}`);
    await page.getByRole("heading", { level: 1 }).waitFor();
    await page.waitForLoadState("networkidle");
    await page.evaluate(async () => {
      const images = [...document.images];
      // Картинки ниже экрана ленивые: без этого decode() ждал бы их бесконечно.
      for (const image of images) image.loading = "eager";
      await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
    });
    // Инструменты разработчика dev-сервера и TanStack не попадают в PDF.
    await page.addStyleTag({
      content:
        "devframes-dock-embedded, .tsqd-parent-container, [aria-label='Open Tanstack query devtools'] { display: none !important; }",
    });
    await page.emulateMedia({ media: "print" });
    await page.pdf({
      path: join(OUT, locale, `${slug}.pdf`),
      format: "A4",
      printBackground: true,
      margin: { top: "16mm", bottom: "16mm", left: "14mm", right: "14mm" },
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate: `<div style="width:100%;font-size:8px;color:#888;padding:0 14mm;display:flex;justify-content:space-between"><span>${FOOTER[locale]}</span><span class="pageNumber"></span></div>`,
    });
    await page.emulateMedia({ media: "screen" });
    console.log(`${locale}/${slug}.pdf`);
  }
  await context.close();
}
await browser.close();

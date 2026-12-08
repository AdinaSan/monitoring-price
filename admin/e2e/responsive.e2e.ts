import { expect, test, type Page } from "@playwright/test";
import { ACCOUNTS, signIn } from "./support/session";

/**
 * Адаптивность админки (CMN-6.07): на каждой ширине из ТЗ ни один раздел не даёт горизонтальной
 * прокрутки страницы и не вылезает за экран; на телефоне диалоги открываются шторкой снизу.
 * Ширина задаётся в тесте, поэтому прогон — только в проекте `desktop`.
 */
const WIDTHS = [360, 390, 768, 1024, 1280, 1440] as const;
const HEIGHT = 800;
/** Шире этого — обычный диалог, уже — шторка (vaul), как в `ResponsiveDialog`. */
const SHEET_MAX_WIDTH = 767;
/** Погрешность округления субпикселей. */
const TOLERANCE_PX = 1;
const PAGES = [
  "/",
  "/widgets",
  "/review",
  "/export",
  "/photos",
  "/photos?view=sku",
  "/operators",
  "/operators/0194a1b2-7c3d-7e8f-9a0b-000900000100",
  "/indexes",
  "/indexes?tab=categories",
  "/indexes?tab=median",
  "/indexes?tab=history",
  "/indexes/history/import",
  "/profile",
  "/settings/baskets",
  "/settings/skus",
  "/settings/locations",
  "/settings/parameters",
  "/settings/metrics",
  "/settings/bot",
  "/settings/roles",
  "/help/start",
  "/help/operator",
] as const;
const OFFENDERS_SHOWN = 5;

/** Элементы за правым краем экрана, кроме тех, что внутри своей прокручиваемой области (таблицы). */
function overflowOf(page: Page, tolerance: number) {
  return page.evaluate(
    ({ tolerance: slack, shown }) => {
      const width = window.innerWidth;
      const insideScroller = (element: Element): boolean => {
        for (let node = element.parentElement; node; node = node.parentElement) {
          const { overflowX } = getComputedStyle(node);
          if (overflowX === "auto" || overflowX === "scroll" || overflowX === "hidden") return true;
        }
        return false;
      };
      const offenders = [...document.body.querySelectorAll("*")]
        .filter((element) => {
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && rect.right > width + slack && !insideScroller(element);
        })
        .slice(0, shown)
        .map((element) => {
          const id = element.id ? `#${element.id}` : "";
          const text = (element.textContent || "").trim().slice(0, 40);
          return `${element.tagName.toLowerCase()}${id} «${text}» → ${String(Math.round(element.getBoundingClientRect().right))}px`;
        });
      return {
        pageOverflow: document.documentElement.scrollWidth - width,
        offenders,
      };
    },
    { tolerance, shown: OFFENDERS_SHOWN },
  );
}

/** Ширина задаётся в самом тесте: в проекте `mobile` прогон не нужен. */
function desktopOnly() {
  test.skip(test.info().project.name !== "desktop", "ширина задаётся в тесте");
}

for (const width of WIDTHS) {
  test(`${String(width)} px: разделы без горизонтальной прокрутки`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(PAGES.length * 10_000);
    await page.setViewportSize({ width, height: HEIGHT });
    await signIn(page, ACCOUNTS.superadmin);
    const problems: string[] = [];
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.waitForLoadState("networkidle");
      const { pageOverflow, offenders } = await overflowOf(page, TOLERANCE_PX);
      if (pageOverflow > TOLERANCE_PX || offenders.length > 0) {
        problems.push(`${path}: +${String(pageOverflow)}px; ${offenders.join("; ")}`);
      }
    }
    expect(problems).toEqual([]);
  });
}

for (const width of [360, 1440] as const) {
  test(`${String(width)} px: диалог — ${width <= SHEET_MAX_WIDTH ? "шторка снизу" : "окно"}`, async ({
    page,
  }) => {
    desktopOnly();
    await page.setViewportSize({ width, height: HEIGHT });
    await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/settings/roles");
    await page.getByRole("button", { name: "Добавить сотрудника" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const sheet = await dialog.evaluate((element) => element.hasAttribute("data-vaul-drawer"));
    expect(sheet).toBe(width <= SHEET_MAX_WIDTH);
  });
}

test("проверка ловит блок шире экрана", async ({ page }) => {
  desktopOnly();
  await page.setViewportSize({ width: 360, height: HEIGHT });
  await signIn(page, ACCOUNTS.superadmin);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => {
    const wide = document.createElement("div");
    wide.style.width = "900px";
    wide.textContent = "wide";
    document.querySelector("main")?.append(wide);
  });
  const { pageOverflow, offenders } = await overflowOf(page, TOLERANCE_PX);
  expect(pageOverflow).toBeGreaterThan(TOLERANCE_PX);
  expect(offenders.length).toBeGreaterThan(0);
});

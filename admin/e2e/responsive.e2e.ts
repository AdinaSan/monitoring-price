import { expect, test, type Page } from "@playwright/test";
import { basketImportPath, basketPath, ROUTES } from "../src/shared/config/routes";
import { openAnalytics } from "./support/dashboard";
import { openReviewMarket, REVIEW_MARKET, reviewStep } from "./support/review";
import { ACCOUNTS, signIn } from "./support/session";

/**
 * Адаптивность админки (CMN-6.07): на каждой ширине из ТЗ ни один раздел не даёт горизонтальной
 * прокрутки страницы и не вылезает за экран; на телефоне диалоги открываются шторкой снизу.
 * С 1024 px заголовок страницы (H1) занимает не больше двух строк — крупный кегль в узкой колонке
 * рядом с меню («Обучение», настройки) ломал его на три–пять.
 * Ширина задаётся в тесте, поэтому прогон — только в проекте `desktop`.
 */
const WIDTHS = [360, 390, 768, 1024, 1280, 1440] as const;
const HEIGHT = 800;
/** Шире этого — обычный диалог, уже — шторка (vaul), как в `ResponsiveDialog`. */
const SHEET_MAX_WIDTH = 767;
/** С этой ширины H1 обязан уложиться в `TITLE_MAX_LINES` строк. */
const TITLE_CHECK_MIN_WIDTH = 1024;
const TITLE_MAX_LINES = 2;
/** Корзина KVI мока (`src/shared/api/mock/baskets-seed.ts`). */
const KVI_BASKET_ID = "0194a1b2-0000-7000-8000-003100000001";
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
  ROUTES.settingsBasketNew,
  basketPath(KVI_BASKET_ID),
  basketImportPath(KVI_BASKET_ID),
  "/settings/skus",
  "/settings/skus/import",
  "/settings/competitors",
  "/settings/competitors/import",
  "/settings/our-stores",
  "/settings/our-stores/import",
  "/settings/regions",
  "/settings/parameters",
  "/settings/metrics",
  "/settings/bot",
  "/settings/roles",
  "/settings/roles?tab=operators",
  "/help/start",
  "/help/scenario",
  "/help/testing",
  "/help/operator",
  "/help/approver",
  "/help/superadmin",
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

/** Сколько строк занимает H1: высота блока / межстрочный интервал. */
function titleLinesOf(page: Page) {
  return page.getByRole("heading", { level: 1 }).evaluate((element) => {
    const lineHeight = parseFloat(getComputedStyle(element).lineHeight);
    return Math.round(element.getBoundingClientRect().height / lineHeight);
  });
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
      if (width >= TITLE_CHECK_MIN_WIDTH) {
        const lines = await titleLinesOf(page);
        if (lines > TITLE_MAX_LINES) problems.push(`${path}: H1 в ${String(lines)} строки`);
      }
    }
    expect(problems).toEqual([]);
  });
}

test("360 px: дашборд с раскрытыми «Графиками и виджетами» без горизонтальной прокрутки", async ({
  page,
}) => {
  desktopOnly();
  await page.setViewportSize({ width: 360, height: HEIGHT });
  const t = await signIn(page, ACCOUNTS.superadmin);
  await page.goto("/");
  await openAnalytics(page, t);
  await page.waitForLoadState("networkidle");
  const { pageOverflow, offenders } = await overflowOf(page, TOLERANCE_PX);
  expect(offenders).toEqual([]);
  expect(pageOverflow).toBeLessThanOrEqual(TOLERANCE_PX);
});

for (const width of [360, 1280] as const) {
  test(`${String(width)} px: шаги мастера корзины и редакторы её страницы без прокрутки вбок`, async ({
    page,
  }) => {
    desktopOnly();
    await page.setViewportSize({ width, height: HEIGHT });
    const t = await signIn(page, ACCOUNTS.superadmin);
    const problems: string[] = [];
    const check = async (name: string) => {
      await page.waitForLoadState("networkidle");
      const { pageOverflow, offenders } = await overflowOf(page, TOLERANCE_PX);
      if (pageOverflow > TOLERANCE_PX || offenders.length > 0) {
        problems.push(`${name}: +${String(pageOverflow)}px; ${offenders.join("; ")}`);
      }
    };
    await page.goto(ROUTES.settingsBasketNew);
    await page.getByRole("button", { name: t("basket_wizard.set_own") }).click();
    await page
      .getByRole("button", { name: /^Показать: / })
      .first()
      .click();
    const steps = page.getByRole("navigation", { name: t("basket_wizard.steps_label") });
    for (const step of ["what", "where", "who", "when"] as const) {
      await steps.getByRole("button", { name: t(`basket_wizard.step_${step}`) }).click();
      if (step === "where") await page.getByRole("checkbox", { name: /^Сеть А/ }).click();
      await check(step);
      // Кнопки шага на телефоне остаются на экране при любой длине списка.
      const action = step === "when" ? t("basket_wizard.launch") : t("basket_wizard.next");
      if (width <= SHEET_MAX_WIDTH) {
        await expect(page.getByRole("button", { name: action, exact: true })).toBeInViewport();
      }
    }
    await page.goto(basketPath(KVI_BASKET_ID));
    for (const part of ["where", "who", "when"] as const) {
      const title = t(`basket_wizard.title_${part}`);
      await page.getByRole("button", { name: `${t("basket_wizard.edit")}: ${title}` }).click();
      await check(`страница, ${part}`);
    }
    expect(problems).toEqual([]);
  });
}

for (const width of [360, 1024, 1280] as const) {
  test(`${String(width)} px: шаги проверки маркета без прокрутки вбок`, async ({ page }) => {
    desktopOnly();
    await page.setViewportSize({ width, height: HEIGHT });
    const t = await signIn(page, ACCOUNTS.superadmin);
    const problems: string[] = [];
    for (const market of [REVIEW_MARKET.remarks, REVIEW_MARKET.unfinished]) {
      await openReviewMarket(page, t, market);
      for (const step of ["remarks", "clean", "result"] as const) {
        await reviewStep(page, t, step).click();
        await page.waitForLoadState("networkidle");
        const { pageOverflow, offenders } = await overflowOf(page, TOLERANCE_PX);
        if (pageOverflow > TOLERANCE_PX || offenders.length > 0) {
          problems.push(`${market}, ${step}: +${String(pageOverflow)}px; ${offenders.join("; ")}`);
        }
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

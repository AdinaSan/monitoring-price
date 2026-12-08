import type { Page } from "@playwright/test";

/** Погрешность округления субпикселей. */
export const TOLERANCE_PX = 1;
const OFFENDERS_SHOWN = 5;

export interface OverflowReport {
  /** На сколько пикселей страница шире экрана (0 — без горизонтальной прокрутки). */
  pageOverflow: number;
  /** Элементы за правым краем, кроме тех, что внутри своей прокручиваемой области. */
  offenders: string[];
}

/** Горизонтальное переполнение страницы (CMN-6.07): так же, как в `admin/e2e/responsive.e2e.ts`. */
export function overflowOf(page: Page): Promise<OverflowReport> {
  return page.evaluate(
    ({ slack, shown }) => {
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
          const text = (element.textContent || "").trim().slice(0, 40);
          const right = String(Math.round(element.getBoundingClientRect().right));
          return `${element.tagName.toLowerCase()} «${text}» → ${right}px`;
        });
      return { pageOverflow: document.documentElement.scrollWidth - width, offenders };
    },
    { slack: TOLERANCE_PX, shown: OFFENDERS_SHOWN },
  );
}

import { useEffect } from "react";
import { pageLoaders } from "./lazy-routes";

/**
 * Экраны, на которые оператор переходит сразу после «Моих заданий»: список SKU и карточка; сканер —
 * чтобы открывался без ожидания и при плохой связи (распознаватель zxing грузится только по нужде).
 */
const HOT_PAGES = [pageLoaders.skuList, pageLoaders.skuCard, pageLoaders.scanner];
/** Если браузер не умеет `requestIdleCallback`, подгружаем через эту паузу, мс. */
const FALLBACK_DELAY_MS = 200;

/**
 * Подгружает чанки горячих экранов в простое браузера, пока оператор смотрит «Мои задания»:
 * нажатие на маркет открывает список без ожидания сети (цель WA-6.02: список ≤ 2 с).
 */
export function usePrefetchHotPages(): void {
  useEffect(() => {
    const load = () => {
      for (const loader of HOT_PAGES) void loader();
    };
    if ("requestIdleCallback" in window) {
      const handle = window.requestIdleCallback(load);
      return () => window.cancelIdleCallback(handle);
    }
    const timer = setTimeout(load, FALLBACK_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
}

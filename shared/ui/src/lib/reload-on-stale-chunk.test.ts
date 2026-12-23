import { beforeEach, expect, it, vi } from "vitest";
import { reloadOnStaleChunk } from "./reload-on-stale-chunk";

beforeEach(() => sessionStorage.clear());

it("устаревший файл раздела: обновляет страницу один раз, повтор — показывает ошибку", () => {
  const reload = vi.fn();
  reloadOnStaleChunk(reload);
  const first = new Event("vite:preloadError", { cancelable: true });
  window.dispatchEvent(first);
  expect(reload).toHaveBeenCalledTimes(1);
  expect(first.defaultPrevented).toBe(true);

  const second = new Event("vite:preloadError", { cancelable: true });
  window.dispatchEvent(second);
  expect(reload).toHaveBeenCalledTimes(1);
  expect(second.defaultPrevented).toBe(false);
});

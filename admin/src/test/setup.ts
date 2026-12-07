import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { i18n } from "@/shared/i18n";
import { resetTestAdminApi } from "./api-double";
import { restoreViewport } from "./viewport";

vi.mock("@/shared/api/instance", async () => {
  const { delegatingAdminApi } = await import("./api-double");
  return { adminApi: delegatingAdminApi };
});

beforeEach(async () => {
  localStorage.clear(); // выбранный регион и язык не переходят из теста в тест
  resetTestAdminApi();
  await i18n.changeLanguage("ru");
});

afterEach(() => {
  cleanup();
  restoreViewport();
});

restoreViewport();

// Radix (чекбокс и др.) следит за размером элемента; в jsdom ResizeObserver нет.
class ResizeObserverStub implements ResizeObserver {
  observe = (): void => undefined;
  unobserve = (): void => undefined;
  disconnect = (): void => undefined;
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);

// Шторки (vaul) и Radix захватывают указатель; в jsdom этих методов нет.
Object.assign(Element.prototype, {
  setPointerCapture: (): void => undefined,
  releasePointerCapture: (): void => undefined,
  hasPointerCapture: (): boolean => false,
  // Radix Select прокручивает выбранный пункт к видимой области.
  scrollIntoView: (): void => undefined,
});

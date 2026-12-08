import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(() => {
  cleanup();
});

// Radix и cmdk следят за размером элементов; в jsdom ResizeObserver нет.
class ResizeObserverStub implements ResizeObserver {
  observe = (): void => undefined;
  unobserve = (): void => undefined;
  disconnect = (): void => undefined;
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);

// vaul читает медиазапросы; режим кита в тестах задаёт `UiProvider mode`, поэтому запросы не совпадают.
class MediaQueryListStub extends EventTarget implements MediaQueryList {
  readonly matches = false;
  readonly media: string;
  onchange = null;
  addListener = (): void => undefined;
  removeListener = (): void => undefined;
  constructor(query: string) {
    super();
    this.media = query;
  }
}
vi.stubGlobal("matchMedia", (query: string): MediaQueryList => new MediaQueryListStub(query));

// Шторки (vaul) и Radix захватывают указатель, cmdk прокручивает активный пункт; в jsdom этих методов нет.
Object.assign(Element.prototype, {
  setPointerCapture: (): void => undefined,
  releasePointerCapture: (): void => undefined,
  hasPointerCapture: (): boolean => false,
  scrollIntoView: (): void => undefined,
});

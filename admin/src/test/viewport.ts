/**
 * Подмена `matchMedia` в тестах: jsdom его не знает, а кит определяет мобильный режим именно по нему.
 * По умолчанию все запросы не совпадают (десктоп); `useMobileViewport` делает экран узким (телефон).
 */
class MediaQueryListStub extends EventTarget implements MediaQueryList {
  readonly matches: boolean;
  readonly media: string;
  onchange = null;
  addListener = (): void => undefined;
  removeListener = (): void => undefined;
  constructor(query: string, matches: boolean) {
    super();
    this.media = query;
    this.matches = matches;
  }
}

function stubMatchMedia(matches: boolean): void {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string): MediaQueryList => new MediaQueryListStub(query, matches),
  });
}

/** Все медиазапросы совпадают: экран считается узким (телефон). */
export function useMobileViewport(): void {
  stubMatchMedia(true);
}

/** Десктоп: ни один медиазапрос не совпадает. */
export function restoreViewport(): void {
  stubMatchMedia(false);
}

import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";

/** Пауза перед открытием: курсор, проходящий мимо, не вызывает окошко. */
const OPEN_DELAY_MS = 150;
/** Пауза перед закрытием: хватает, чтобы перевести курсор с кнопки на окошко. */
const CLOSE_DELAY_MS = 200;

/**
 * `peek` — открыто наведением или фокусом и закроется само; `pinned` — открыто мышью по нажатию;
 * `entered` — открыто с клавиатуры, фокус внутри, чтобы дойти до ссылок.
 */
type HintMode = "closed" | "peek" | "pinned" | "entered";

const keepFocus = (event: Event) => event.preventDefault();

/** Окошко-подсказка: наведение, фокус с клавиатуры и нажатие. */
export function useHintPopover() {
  const [mode, setMode] = useState<HintMode>("closed");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  /** Фокус вернули сами — это не повод открыть окошко снова. */
  const returning = useRef(false);
  const cancel = () => clearTimeout(timer.current);
  const inContent = (node: EventTarget | null) =>
    node instanceof Node && contentRef.current?.contains(node) === true;

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (mode === "entered") contentRef.current?.focus();
  }, [mode]);

  const close = () => {
    cancel();
    setMode("closed");
  };
  const later = (next: HintMode, delay: number) => {
    cancel();
    timer.current = setTimeout(
      () => setMode((current) => (current === "closed" || current === "peek" ? next : current)),
      delay,
    );
  };
  const enter = (event: PointerEvent) => {
    if (event.pointerType !== "touch") later("peek", OPEN_DELAY_MS);
  };
  const leave = (event: PointerEvent) => {
    if (event.pointerType !== "touch") later("closed", CLOSE_DELAY_MS);
  };

  return {
    open: mode !== "closed",
    // Escape и нажатие мимо окошка; открытие по нажатию — в `onClick` кнопки.
    onOpenChange: (open: boolean) => {
      if (open) return;
      if (inContent(document.activeElement)) {
        returning.current = true;
        triggerRef.current?.focus();
        returning.current = false;
      }
      close();
    },
    triggerProps: {
      ref: triggerRef,
      onPointerEnter: enter,
      onPointerLeave: leave,
      onFocus: (event: FocusEvent<HTMLButtonElement>) => {
        if (returning.current || !event.currentTarget.matches(":focus-visible")) return;
        setMode((current) => (current === "closed" ? "peek" : current));
      },
      onBlur: (event: FocusEvent) => {
        if (!inContent(event.relatedTarget)) close();
      },
      onClick: (event: MouseEvent) => {
        // Своё переключение вместо встроенного: нажатие по открытому наведением окошку его закрепляет.
        event.preventDefault();
        cancel();
        // `detail === 0` — Enter или пробел, а не мышь.
        const opened: HintMode = event.detail === 0 ? "entered" : "pinned";
        setMode((current) => (current === "closed" || current === "peek" ? opened : "closed"));
      },
    },
    contentProps: {
      ref: contentRef,
      tabIndex: -1,
      onPointerEnter: cancel,
      onPointerLeave: leave,
      onOpenAutoFocus: keepFocus,
      onCloseAutoFocus: keepFocus,
    },
  };
}

import { useEffect, useRef, type PointerEvent } from "react";

/** Минимальный горизонтальный сдвиг пальца (px), с которого жест считается листанием. */
const SWIPE_MIN_DISTANCE_PX = 50;

interface ViewerInput {
  onPrevious: () => void;
  onNext: () => void;
}

/**
 * Листание фото: стрелки клавиатуры (десктоп) и горизонтальный свайп по снимку (телефон).
 * Вертикальный жест остаётся шторке — она закрывается свайпом вниз.
 */
export function useViewerInput({ onPrevious, onNext }: ViewerInput) {
  const start = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") onPrevious();
      else if (event.key === "ArrowRight") onNext();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onPrevious, onNext]);

  return {
    onPointerDown: (event: PointerEvent) => {
      start.current = { x: event.clientX, y: event.clientY };
    },
    onPointerUp: (event: PointerEvent) => {
      const from = start.current;
      start.current = null;
      if (!from) return;
      const dx = event.clientX - from.x;
      const dy = event.clientY - from.y;
      if (Math.abs(dx) < SWIPE_MIN_DISTANCE_PX || Math.abs(dx) < Math.abs(dy)) return;
      if (dx < 0) onNext();
      else onPrevious();
    },
    onPointerCancel: () => {
      start.current = null;
    },
  };
}

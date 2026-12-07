import { useEffect } from "react";
import type { ReviewRow } from "@/shared/api";

/** Клавиши «Проверки» на десктопе (AD-5.02): ↑/↓ — строка, A — принять, R — вернуть, пробел — выбрать. */
export const REVIEW_HOTKEYS = {
  next: "ArrowDown",
  previous: "ArrowUp",
  accept: "a",
  return: "r",
  toggle: " ",
} as const;

export interface ReviewHotkeyHandlers {
  rows: readonly ReviewRow[];
  selectedId: string | null;
  enabled: boolean;
  onSelect: (rowId: string) => void;
  onAccept: (row: ReviewRow) => void;
  onReturn: (row: ReviewRow) => void;
  onToggle: (rowId: string) => void;
}

/** Не перехватываем клавиши, пока фокус в поле ввода или открыто окно. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
    target.closest("[role='dialog']") !== null
  );
}

export function useReviewHotkeys(handlers: ReviewHotkeyHandlers): void {
  const { rows, selectedId, enabled, onSelect, onAccept, onReturn, onToggle } = handlers;
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      const index = rows.findIndex((row) => row.id === selectedId);
      const current = rows[index];
      const key = event.key.toLowerCase();
      const move = (delta: number) => {
        const next = rows[Math.min(Math.max(index + delta, 0), rows.length - 1)];
        if (next) onSelect(next.id);
      };
      if (event.key === REVIEW_HOTKEYS.next) move(1);
      else if (event.key === REVIEW_HOTKEYS.previous) move(-1);
      else if (current && key === REVIEW_HOTKEYS.accept) onAccept(current);
      else if (current && key === REVIEW_HOTKEYS.return) onReturn(current);
      else if (current && event.key === REVIEW_HOTKEYS.toggle) onToggle(current.id);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rows, selectedId, enabled, onSelect, onAccept, onReturn, onToggle]);
}

import type { FormulaFunction } from "./metric-labels";

/** Формула, разрезанная по позиции ошибки: до, сам символ и остаток. Позиция за концом строки — пустая отметка. */
export interface FormulaSplit {
  before: string;
  mark: string;
  after: string;
}

export function splitAtIssue(formula: string, position: number): FormulaSplit {
  const at = Math.min(Math.max(position, 0), formula.length);
  return {
    before: formula.slice(0, at),
    mark: formula.slice(at, at + 1),
    after: formula.slice(at + 1),
  };
}

export interface InsertResult {
  value: string;
  /** Где поставить курсор после вставки. */
  caret: number;
}

/**
 * Вставляет фрагмент на место выделения (или курсора) и возвращает новое значение и положение курсора.
 * `caretInside` — сдвиг курсора от начала фрагмента (для функции — между скобками).
 */
export function insertSnippet(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  snippet: string,
  caretInside = snippet.length,
): InsertResult {
  const start = Math.min(selectionStart, selectionEnd);
  const end = Math.max(selectionStart, selectionEnd);
  return {
    value: `${value.slice(0, start)}${snippet}${value.slice(end)}`,
    caret: start + caretInside,
  };
}

/** Заготовка функции для вставки: `SUM()` с курсором между скобками; без аргументов (`NA()`) — курсор после. */
export function functionSnippet(spec: Pick<FormulaFunction, "name" | "max_args">): {
  text: string;
  caretInside: number;
} {
  const text = `${spec.name}()`;
  return { text, caretInside: spec.max_args === 0 ? text.length : text.length - 1 };
}

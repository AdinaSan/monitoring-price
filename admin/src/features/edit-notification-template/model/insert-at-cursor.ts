export interface InsertResult {
  value: string;
  /** Где должен оказаться курсор после вставки. */
  caret: number;
}

/** Вставляет текст на место выделения `[start, end)`; границы приводятся к длине значения. */
export function insertAt(value: string, start: number, end: number, insert: string): InsertResult {
  const from = Math.max(0, Math.min(start, value.length));
  const to = Math.max(from, Math.min(end, value.length));
  return { value: value.slice(0, from) + insert + value.slice(to), caret: from + insert.length };
}

/** Вставка переменной в виде `{{name}}`. */
export function placeholderOf(variable: string): string {
  return `{{${variable}}}`;
}

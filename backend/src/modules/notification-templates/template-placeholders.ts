/** Подстановка `{{name}}`: имя — латиница в нижнем регистре, цифры и `_`. */
const PLACEHOLDER = /\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g;
const BRACES = /\{\{|\}\}/g;

export type PlaceholderProblem =
  { kind: 'unknown'; name: string } | { kind: 'malformed' };

/**
 * Проверка текста шаблона: все `{{…}}` — известные переменные события, лишних или
 * незакрытых фигурных скобок нет. Пустой список — текст в порядке.
 */
export function placeholderProblems(
  text: string,
  allowed: readonly string[],
): PlaceholderProblem[] {
  const problems: PlaceholderProblem[] = [];
  const known = new Set(allowed);
  let placeholders = 0;
  for (const match of text.matchAll(PLACEHOLDER)) {
    placeholders += 1;
    const name = match[1] ?? '';
    if (!known.has(name)) problems.push({ kind: 'unknown', name });
  }
  const braces = text.match(BRACES)?.length ?? 0;
  if (braces !== placeholders * 2) problems.push({ kind: 'malformed' });
  return problems;
}

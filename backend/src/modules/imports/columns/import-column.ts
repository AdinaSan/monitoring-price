/** Колонка шаблона загрузки. */
export interface ImportColumn<K extends string = string> {
  /** Ключ колонки в API и в отчёте (`our_price`). */
  readonly key: K;
  /** Заголовок в шаблоне — так колонка подписана в выгружаемом шаблоне. */
  readonly header: string;
  /** Другие написания заголовка (сравниваются после нормализации). Ключ подходит всегда. */
  readonly aliases?: readonly string[];
  /** Заголовок начинается с … — для заголовков с переменной частью («Объём продаж 12.09 - 22.09»). */
  readonly prefixes?: readonly string[];
  readonly required: boolean;
}

const LETTERS = 26;
const CHAR_CODE_A = 65;

/** Номер колонки (с 0) → буква Excel: 0 → A, 25 → Z, 26 → AA. */
export function columnLetter(index: number): string {
  let rest = index + 1;
  let letter = '';
  while (rest > 0) {
    const remainder = (rest - 1) % LETTERS;
    letter = String.fromCharCode(CHAR_CODE_A + remainder) + letter;
    rest = Math.floor((rest - 1) / LETTERS);
  }
  return letter;
}

/**
 * Заголовок для сравнения: нижний регистр, «ё» → «е», без лишних пробелов,
 * без пометок «*» и двоеточия в конце.
 */
export function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[\s\u00a0\u202f]+/g, ' ')
    .replace(/[\s*:]+$/, '')
    .trim();
}

export function matchesColumn(
  column: ImportColumn,
  normalized: string,
): boolean {
  const exact = [column.key, column.header, ...(column.aliases ?? [])];
  if (exact.some((name) => normalizeHeader(name) === normalized)) {
    return true;
  }
  return (column.prefixes ?? []).some((prefix) =>
    normalized.startsWith(normalizeHeader(prefix)),
  );
}

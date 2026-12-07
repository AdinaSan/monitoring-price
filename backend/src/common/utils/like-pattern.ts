const LIKE_SPECIAL_CHARS = /[\\%_]/g;

/** Шаблон `%текст%` для ILIKE: служебные символы LIKE экранируются. */
export function containsPattern(text: string): string {
  return `%${text.replace(LIKE_SPECIAL_CHARS, (char) => `\\${char}`)}%`;
}

const LIKE_SPECIAL_CHARS = /[\\%_]/g;

/** Шаблон ILIKE «содержит подстроку» с экранированием `%`, `_` и `\`. */
export function containsPattern(value: string): string {
  return `%${value.replace(LIKE_SPECIAL_CHARS, (char) => `\\${char}`)}%`;
}

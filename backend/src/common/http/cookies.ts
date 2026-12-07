const COOKIE_PAIR_SEPARATOR = ';';
const COOKIE_VALUE_SEPARATOR = '=';

/**
 * Значение cookie из заголовка `Cookie` (`a=1; b=2`). Без cookie-parser:
 * админке нужна одна cookie, а разбор в одном месте проще проверить тестом.
 * Некорректное percent-кодирование — значение берётся как есть.
 */
export function readCookie(
  header: string | undefined,
  name: string,
): string | undefined {
  if (header === undefined) {
    return undefined;
  }
  for (const pair of header.split(COOKIE_PAIR_SEPARATOR)) {
    const separatorIndex = pair.indexOf(COOKIE_VALUE_SEPARATOR);
    if (separatorIndex < 0) {
      continue;
    }
    if (pair.slice(0, separatorIndex).trim() !== name) {
      continue;
    }
    const raw = pair.slice(separatorIndex + 1).trim();
    return raw.length > 0 ? safeDecode(raw) : undefined;
  }
  return undefined;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

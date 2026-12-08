/**
 * Поиск по спискам выбора: без регистра, без диакритики и без апострофов.
 * «ферг» найдёт «Ферганская обл.», «fargona» — «Fargʼona viloyati», «toshkent» — «Toşkent».
 */

/** Апострофы узбекской латиницы и то, что набирают вместо них: ʼ ʻ ' ` ’ ‘. */
const APOSTROPHES = /[ʼʻ'`’‘]/g;
/** Комбинируемые знаки после NFD: ö → o, ş → s, ç → c, ğ → g, ё → е, й → и. */
const COMBINING_MARKS = /\p{M}/gu;
const WHITESPACE = /\s+/;

/** Приводит строку к виду для сравнения при поиске. */
export function normalizeSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(COMBINING_MARKS, "")
    .replace(APOSTROPHES, "")
    .toLowerCase()
    .trim();
}

/**
 * `true`, если хотя бы одна из строк содержит все слова запроса (в любом порядке).
 * Пустой запрос подходит всем.
 */
export function matchesSearch(texts: readonly string[], query: string): boolean {
  const words = normalizeSearchText(query).split(WHITESPACE).filter(Boolean);
  if (words.length === 0) return true;
  return texts.some((text) => {
    const haystack = normalizeSearchText(text);
    return words.every((word) => haystack.includes(word));
  });
}

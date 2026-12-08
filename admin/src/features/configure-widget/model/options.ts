/** Значение выбора «не задано» (все регионы / корзины / сети, последняя волна, как в шапке). */
export const UNSET = "__unset";

/** Период рядов, недель: варианты выбора; по умолчанию у бэкенда — 12. */
export const WEEKS_OPTIONS = [4, 8, 12, 26, 52] as const;
export const DEFAULT_WEEKS = 12;

/** Сколько позиций показать; по умолчанию у бэкенда — 10. */
export const LIMIT_OPTIONS = [5, 10, 20] as const;
export const DEFAULT_LIMIT = 10;

/** Сколько сетей и корзин подгружаем в выбор (справочники небольшие). */
export const LOOKUP_PAGE_SIZE = 100;

/** Ключ недели волн для значения выбора: `2026-49`. */
export const weekKey = (isoYear: number, number: number): string =>
  `${String(isoYear)}-${String(number)}`;

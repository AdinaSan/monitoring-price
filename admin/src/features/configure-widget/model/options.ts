/** Значение выбора «не задано» (все регионы / корзины / сети, последняя волна, как в шапке). */
export const UNSET = "__unset";

/** Период рядов, недель: варианты выбора. */
export const WEEKS_OPTIONS = [4, 8, 12, 26, 52] as const;

/** Сколько позиций показать: варианты выбора. */
export const LIMIT_OPTIONS = [5, 10, 20] as const;

/** Сколько сетей и корзин подгружаем в выбор (справочники небольшие). */
export const LOOKUP_PAGE_SIZE = 100;

/** Ключ недели волн для значения выбора: `2026-49`. */
export const weekKey = (isoYear: number, number: number): string =>
  `${String(isoYear)}-${String(number)}`;

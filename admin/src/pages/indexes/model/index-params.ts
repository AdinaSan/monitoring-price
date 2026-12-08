/** Состояние экрана «Индексы» в адресной строке: ссылкой можно поделиться, «Назад» возвращает выбор. */
export const INDEX_TABS = ["competitors", "categories", "median", "history"] as const;
export type IndexTab = (typeof INDEX_TABS)[number];

/** Последняя неделя с волнами — значение выбора недели по умолчанию. */
export const WEEK_LATEST = "latest";

export const PARAM = {
  tab: "tab",
  week: "week",
  draft: "draft",
  exact: "exact",
  basket: "basket",
} as const;

const FLAG_ON = "1";

export interface IndexParams {
  tab: IndexTab;
  /** `latest` или `2026-49`. */
  week: string;
  /** Черновик: PI по всем внесённым ценам, а не только по утверждённым маркетам. */
  draft: boolean;
  /** Только точные совпадения: без аналогов. */
  exact: boolean;
  /** Корзина для тренда, вклада, отчётов и медианы; `null` — первая корзина недели. */
  basket: string | null;
}

export interface WeekKey {
  isoYear: number;
  number: number;
}

const WEEK_PATTERN = /^(\d{4})-(\d{1,2})$/;

export const weekValue = (week: WeekKey): string =>
  `${String(week.isoYear)}-${String(week.number)}`;

/** `2026-49` → неделя; `latest` или мусор → `null` (последняя неделя). */
export function parseWeek(value: string): WeekKey | null {
  const match = WEEK_PATTERN.exec(value);
  if (!match) return null;
  return { isoYear: Number(match[1]), number: Number(match[2]) };
}

export function readParams(params: URLSearchParams): IndexParams {
  const tab = INDEX_TABS.find((item) => item === params.get(PARAM.tab)) ?? "competitors";
  const week = params.get(PARAM.week);
  return {
    tab,
    week: week && parseWeek(week) ? week : WEEK_LATEST,
    draft: params.get(PARAM.draft) === FLAG_ON,
    exact: params.get(PARAM.exact) === FLAG_ON,
    basket: params.get(PARAM.basket),
  };
}

/**
 * Новые параметры адреса: значения по умолчанию не пишутся, чужие параметры (например, `region` шапки)
 * сохраняются как были.
 */
export function writeParams(
  previous: URLSearchParams,
  patch: Partial<IndexParams>,
): URLSearchParams {
  const next = { ...readParams(previous), ...patch };
  const updated = new URLSearchParams(previous);
  const put = (name: string, value: string | null) => {
    if (value === null) updated.delete(name);
    else updated.set(name, value);
  };
  put(PARAM.tab, next.tab === "competitors" ? null : next.tab);
  put(PARAM.week, next.week === WEEK_LATEST ? null : next.week);
  put(PARAM.draft, next.draft ? FLAG_ON : null);
  put(PARAM.exact, next.exact ? FLAG_ON : null);
  put(PARAM.basket, next.basket);
  return updated;
}

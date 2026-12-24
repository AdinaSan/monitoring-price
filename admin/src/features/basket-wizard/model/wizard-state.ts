import type { TFunction } from "i18next";
import { setName, type WaveDates } from "@/entities/basket";
import { EMPTY_GOODS, OWN_SET, type Goods, type SetChoice } from "@/features/basket-goods";
import { SKU_SETS, type BasketKind } from "@/shared/api";

export const STEPS = ["what", "where", "who", "when"] as const;
export type Step = (typeof STEPS)[number];

/** Всё, что заполняют в мастере; остальное вычисляется из этого и справочников. */
export interface WizardState {
  kind: BasketKind;
  goods: Goods;
  name: string;
  description: string;
  /** Id ответственного; пусто — без ответственного. */
  ownerId: string;
  /** Отмеченные строки шага «Где» (`PlaceLine.key`). */
  placeKeys: readonly string[];
  /** Регион → наш магазин, с которым сравниваем. */
  regionStores: Readonly<Record<string, string>>;
  operatorIds: readonly string[];
  dates: WaveDates;
}

const REGULAR_REPEAT = "week";

export const EMPTY_WIZARD: WizardState = {
  kind: "regular",
  goods: EMPTY_GOODS,
  name: "",
  description: "",
  ownerId: "",
  placeKeys: [],
  regionStores: {},
  operatorIds: [],
  dates: { start: "", end: "", repeat: REGULAR_REPEAT },
};

/** Название подставлено из набора — его можно заменить, не спрашивая. */
const isSetName = (name: string, t: TFunction) => SKU_SETS.some((set) => setName(set, t) === name);

/** Смена типа: товары выбирают заново, разовая корзина собирается один раз. */
export function withKind(state: WizardState, kind: BasketKind, t: TFunction): WizardState {
  if (kind === state.kind) return state;
  return {
    ...state,
    kind,
    goods: EMPTY_GOODS,
    name: isSetName(state.name, t) ? "" : state.name,
    dates: { ...state.dates, repeat: kind === "once" ? "once" : REGULAR_REPEAT },
  };
}

/** Выбор набора заполняет пустое название; введённое вручную не трогает. */
export function withSet(state: WizardState, set: SetChoice, t: TFunction): WizardState {
  const own = state.name.trim() !== "" && !isSetName(state.name, t);
  const name = own ? state.name : set === OWN_SET ? "" : setName(set, t);
  return { ...state, goods: { ...state.goods, set }, name };
}

export function togglePlaces(
  state: WizardState,
  keys: readonly string[],
  selected: boolean,
): WizardState {
  const rest = state.placeKeys.filter((key) => !keys.includes(key));
  return { ...state, placeKeys: selected ? [...rest, ...keys] : rest };
}

export function toggleOperator(state: WizardState, id: string, selected: boolean): WizardState {
  const rest = state.operatorIds.filter((item) => item !== id);
  return { ...state, operatorIds: selected ? [...rest, id] : rest };
}

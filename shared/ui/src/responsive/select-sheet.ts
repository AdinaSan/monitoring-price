/**
 * Раскладка списков выбора с поиском.
 * Шторка — фиксированной высоты, чтобы при фильтрации не прыгала; поиск закреплён сверху,
 * прокручивается только список. Подсветка активного пункта (для стрелок) в шторке видна, только пока
 * фокус внутри списка: иначе первая строка на телефоне выглядит выбранной.
 */
export const sheetContentClass = "h-sheet-max";
export const sheetCommandClass = [
  "min-h-0 flex-1 px-4 pb-4 [&_[cmdk-list]]:flex-1",
  "[&:not(:focus-within)_[cmdk-item][data-selected=true]]:bg-transparent",
].join(" ");

/** Поповер на десктопе: не выше свободного места у поля; поиск на месте, прокручивается список. */
export const popoverContentClass =
  "flex max-h-(--radix-popover-content-available-height) w-(--radix-popover-trigger-width) flex-col p-2";

/** Длинный список держит высоту при фильтрации, чтобы поповер не перескакивал над/под полем. */
const STABLE_LIST_MIN_OPTIONS = 6;

export function popoverListClass(optionCount: number): string {
  return optionCount > STABLE_LIST_MIN_OPTIONS ? "h-72" : "max-h-72";
}

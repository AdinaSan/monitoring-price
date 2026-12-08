import { createContext, useContext } from "react";

/**
 * Подписи списков выбора с поиском. В ките текстов нет: приложение передаёт их один раз
 * через `UiProvider selectLabels` из общего словаря (`select.*` в `@pm/i18n`).
 */
export interface SelectLabels {
  /** Подсказка в поле поиска: «Поиск». */
  search: string;
  /** Пустой результат поиска: «Ничего не найдено». */
  empty: string;
  /** Кнопка закрытия шторки мультивыбора: «Готово». */
  done: string;
  /** «Выбрать все» (найденные). */
  selectAll: string;
  /** «Снять все». */
  clearAll: string;
  /** Счётчик выбранных: «Выбрано: 3». */
  selectedCount: (count: number) => string;
  /** Подпись крестика у чипа: «Убрать „Андижанская обл.“». */
  remove: (item: string) => string;
}

/** Без провайдера: поля остаются рабочими, подписи для скринридера берутся из `title`. */
const EMPTY_LABELS: SelectLabels = {
  search: "",
  empty: "",
  done: "",
  selectAll: "",
  clearAll: "",
  selectedCount: (count) => String(count),
  remove: (item) => item,
};

export const SelectLabelsContext = createContext<SelectLabels>(EMPTY_LABELS);

export function useSelectLabels(): SelectLabels {
  return useContext(SelectLabelsContext);
}

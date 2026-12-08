import type { ReactNode } from "react";
import type { ChoiceOption } from "../components/choice";
import { matchesSearch } from "../lib/search-text";

/** Пункт списка выбора. */
export interface SelectOption<V extends string = string> extends ChoiceOption<V> {
  /**
   * Дополнительные строки для поиска: названия на других языках (RU/UZ/EN), коды.
   * Видимая подпись (`label` или `textValue`) и `meta`-строка ищутся всегда.
   */
  keywords?: readonly string[];
  /** Текст пункта для поиска, чипа и скринридера, если `label` — не строка. */
  textValue?: string;
}

/** Props `ResponsiveSelect` (одиночный выбор). */
export interface ResponsiveSelectProps<V extends string> {
  options: readonly SelectOption<V>[];
  value?: V;
  defaultValue?: V;
  onValueChange?: (value: V) => void;
  /** Текст, пока ничего не выбрано. */
  placeholder: ReactNode;
  /** Заголовок шторки на мобильном и подпись поля для скринридера. */
  title: string;
  id?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  /**
   * Поле поиска над списком. По умолчанию включается само, если пунктов больше
   * `SELECT_SEARCH_THRESHOLD` (8): регионы, города, сети, маркеты. `false` — никогда, `true` — всегда.
   * Ищет без регистра по подписи, `meta` и `keywords` пункта (названия на RU/UZ/EN).
   */
  searchable?: boolean;
}

/**
 * Порог, после которого список выбора сам получает поле поиска: короткие перечисления
 * (роль, статус, язык) остаются простым списком, регионы, сети, маркеты — с поиском.
 */
export const SELECT_SEARCH_THRESHOLD = 8;

/** Нужен ли поиск: явный флаг или длина списка больше порога. */
export function isSearchable(optionCount: number, searchable: boolean | undefined): boolean {
  return searchable ?? optionCount > SELECT_SEARCH_THRESHOLD;
}

/** Текст пункта: строковая подпись, иначе `textValue`, иначе значение. */
export function optionText(option: SelectOption): string {
  if (typeof option.label === "string") return option.label;
  return option.textValue ?? option.value;
}

/** Все строки, по которым ищется пункт. */
export function optionSearchTexts(option: SelectOption): string[] {
  const meta = typeof option.meta === "string" ? [option.meta] : [];
  return [optionText(option), ...meta, ...(option.keywords ?? [])];
}

/** Фильтр cmdk: 1 — пункт подходит, 0 — скрыть. Ключевые слова пункта — его строки поиска. */
export function filterSelectOption(_value: string, search: string, keywords?: string[]): number {
  return matchesSearch(keywords ?? [], search) ? 1 : 0;
}

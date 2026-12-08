/** Названия справочника на трёх языках (регион, город, магазин); перевода может не быть. */
export interface LocalizedNames {
  name_ru: string;
  name_uz?: string | null;
  name_en?: string | null;
}

/**
 * Строки поиска для пункта списка выбора: все непустые названия на RU/UZ/EN,
 * чтобы «Andijon», «Andijan» и «Андижан» находили один и тот же регион при любом языке интерфейса.
 */
export function searchKeywords(names: LocalizedNames): string[] {
  return [names.name_ru, names.name_uz, names.name_en].filter(
    (name): name is string => typeof name === "string" && name !== "",
  );
}

/** Знаков после запятой в фасовке аналога (как на сервере: 0,001 кг). */
const QUANTITY_SCALE = 3;
const QUANTITY_PATTERN = new RegExp(`^\\d{0,6}([.,]\\d{0,${String(QUANTITY_SCALE)}})?$`);

/** Ввод фасовки: цифры и одна запятая или точка; лишнее отбрасывается. */
export function quantityInput(raw: string, previous: string): string {
  const cleaned = raw.replace(/\s/g, "");
  return QUANTITY_PATTERN.test(cleaned) ? cleaned : previous;
}

/** Количество из ввода «0,9» / «900»; `null` — пусто или не больше нуля. */
export function toQuantity(text: string): number | null {
  if (text === "") return null;
  const value = Number(text.replace(",", "."));
  return Number.isFinite(value) && value > 0 ? value : null;
}

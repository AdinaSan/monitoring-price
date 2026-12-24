/** Маска и разбор даты, которую оператор вводит цифрами: «31.12», «31.12.26» или «31.12.2026». */

const DAY_DIGITS = 2;
const MONTH_END = 4;
const FULL_DIGITS = 8;
const SHORT_YEAR_DIGITS = 6;
const CENTURY = 2000;
const pad = (value: number) => String(value).padStart(DAY_DIGITS, "0");

const digitsOf = (text: string) => text.replace(/\D/g, "").slice(0, FULL_DIGITS);

/** Цифры → «ДД.ММ.ГГГГ» по мере ввода: точки ставятся сами. */
export function maskDateText(raw: string): string {
  const digits = digitsOf(raw);
  const parts = [
    digits.slice(0, DAY_DIGITS),
    digits.slice(DAY_DIGITS, MONTH_END),
    digits.slice(MONTH_END),
  ];
  return parts.filter((part) => part !== "").join(".");
}

/** «2026-12-31» → «31.12.2026»; пусто или не дата — пустая строка. */
export function formatDateText(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return match ? `${match[3] ?? ""}.${match[2] ?? ""}.${match[1] ?? ""}` : "";
}

function isoOf(year: number, month: number, day: number): string | null {
  const date = new Date(year, month - 1, day);
  const real =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return real ? `${String(year)}-${pad(month)}-${pad(day)}` : null;
}

/**
 * Введённый текст → дата для API («2026-12-31»). Пусто — пустая строка (даты нет).
 * Год можно не писать: берётся ближайшая такая дата не раньше сегодняшней. Две цифры года — 20ГГ.
 * Не дата («31.02», «5.1») — `null`.
 */
export function parseDateText(text: string, today: Date): string | null {
  const digits = digitsOf(text);
  if (digits === "") return "";
  const day = Number(digits.slice(0, DAY_DIGITS));
  const month = Number(digits.slice(DAY_DIGITS, MONTH_END));
  if (digits.length === MONTH_END) {
    const thisYear = isoOf(today.getFullYear(), month, day);
    const todayIso = isoOf(today.getFullYear(), today.getMonth() + 1, today.getDate());
    if (thisYear !== null && todayIso !== null && thisYear >= todayIso) return thisYear;
    return isoOf(today.getFullYear() + 1, month, day);
  }
  if (digits.length === SHORT_YEAR_DIGITS) {
    return isoOf(CENTURY + Number(digits.slice(MONTH_END)), month, day);
  }
  if (digits.length === FULL_DIGITS) return isoOf(Number(digits.slice(MONTH_END)), month, day);
  return null;
}

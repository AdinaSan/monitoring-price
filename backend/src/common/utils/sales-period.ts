export interface SalesPeriod {
  readonly from: string;
  readonly to: string;
}

/** «Объём продаж 12.09 - 22.09»: день.месяц — день.месяц, года в заголовке нет. */
const PERIOD_PATTERN = /(\d{1,2})\.(\d{1,2})\s*[-–—]\s*(\d{1,2})\.(\d{1,2})/;
const YEAR_LENGTH = 4;
const DATE_PART_LENGTH = 2;

const pad = (value: string): string => value.padStart(DATE_PART_LENGTH, '0');

function isoDate(year: number, month: string, day: string): string | null {
  const date = new Date(Date.UTC(year, Number(month) - 1, Number(day)));
  const valid =
    date.getUTCMonth() === Number(month) - 1 &&
    date.getUTCDate() === Number(day);
  return valid ? `${String(year)}-${pad(month)}-${pad(day)}` : null;
}

/**
 * Период объёма продаж из заголовка колонки. Года в Excel нет: период — последний перед
 * началом версии `validFrom` (конец не позже `validFrom`, начало не позже конца; «25.12 - 03.01»
 * при версии от 05.01.2027 → 2026-12-25 — 2027-01-03). Период хранится как есть, даже если
 * он давно устарел (Q-26). Нет периода в заголовке или дата несуществующая — null.
 */
export function parseSalesPeriod(
  header: string,
  validFrom: string,
): SalesPeriod | null {
  const match = PERIOD_PATTERN.exec(header);
  if (match === null) {
    return null;
  }
  const [, fromDay = '', fromMonth = '', toDay = '', toMonth = ''] = match;
  const startYear = Number(validFrom.slice(0, YEAR_LENGTH));
  const sameYearTo = isoDate(startYear, toMonth, toDay);
  const toYear =
    sameYearTo !== null && sameYearTo > validFrom ? startYear - 1 : startYear;
  const to = isoDate(toYear, toMonth, toDay);
  const sameYearFrom = isoDate(toYear, fromMonth, fromDay);
  const fromYear =
    to !== null && sameYearFrom !== null && sameYearFrom > to
      ? toYear - 1
      : toYear;
  const from = isoDate(fromYear, fromMonth, fromDay);
  return from === null || to === null ? null : { from, to };
}

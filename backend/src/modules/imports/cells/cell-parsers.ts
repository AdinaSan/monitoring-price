import { MS_PER_DAY } from '../../../common/time/clock';
import type { XlsxCell } from '../../../common/xlsx/xlsx.types';
import {
  EXCEL_EPOCH_UTC_MS,
  EXCEL_MAX_SERIAL_DATE,
  FORMULA_ERROR_MARKERS,
  IMPORT_DATE_YEARS,
  NO_PROMO_SENTINEL_DATE,
  NOT_AVAILABLE_MARKERS,
} from '../imports.constants';
import { ImportIssueCode } from '../issues/import-issue-code.enum';
import { cellFail, cellOk, type CellOutcome } from './cell-outcome';

/*
 * Разбор ячеек Excel: числа как в Excel (пробелы-разделители тысяч, запятая или точка
 * в дробной части), даты (ячейка-дата, серийный номер Excel, ДД.ММ.ГГГГ, ГГГГ-ММ-ДД),
 * пустые значения (пусто, #N/A) и ошибки формул.
 */

const SPACES = /[\s\u00a0\u202f]/g;
const PLAIN_NUMBER = /^[-+]?\d+(?:[.,]\d+)?$/;
const GROUPED_NUMBER = /^[-+]?\d{1,3}(?:([.,])\d{3})+(?:([.,])\d+)?$/;
const DOTTED_DATE = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ][\d:.]+Z?)?$/;
const ISO_DATE_LENGTH = 10;
const DECIMAL_BASE = 10;
/** Погрешность float из Excel, при которой число ещё считается целым (4790.0000000001). */
const INTEGER_TOLERANCE = 1e-6;

/** Значение ячейки для параметра `value` в тексте замечания. */
export function displayValue(cell: XlsxCell): string {
  if (cell instanceof Date) {
    return cell.toISOString().slice(0, ISO_DATE_LENGTH);
  }
  return String(cell);
}

/** Пусто, пробелы или #N/A. */
export function isBlankCell(cell: XlsxCell): boolean {
  if (cell === null) {
    return true;
  }
  if (typeof cell !== 'string') {
    return false;
  }
  const text = cell.trim();
  return text.length === 0 || NOT_AVAILABLE_MARKERS.includes(text);
}

function formulaError<T>(cell: XlsxCell): CellOutcome<T> | null {
  return typeof cell === 'string' && FORMULA_ERROR_MARKERS.includes(cell.trim())
    ? cellFail(ImportIssueCode.FormulaError, { value: cell.trim() })
    : null;
}

/** Текст; число — его запись без экспоненты (коды SAP и штрихкоды бывают числовыми ячейками). */
export function readText(cell: XlsxCell): CellOutcome<string | null> {
  if (isBlankCell(cell)) {
    return cellOk(null);
  }
  const error = formulaError<string | null>(cell);
  if (error !== null) {
    return error;
  }
  if (typeof cell === 'number') {
    return Number.isFinite(cell) && Math.abs(cell) <= Number.MAX_SAFE_INTEGER
      ? cellOk(String(cell))
      : cellFail(ImportIssueCode.InvalidValue, { value: String(cell) });
  }
  if (typeof cell === 'string') {
    return cellOk(cell.trim().replace(/\s+/g, ' '));
  }
  return cellFail(ImportIssueCode.InvalidValue, { value: displayValue(cell) });
}

/** Число из строки: «1 234,5», «1234.5», «1,234.50», «1.234,50». */
export function parseNumberText(text: string): number | null {
  const compact = text.replace(SPACES, '');
  if (PLAIN_NUMBER.test(compact)) {
    return Number(compact.replace(',', '.'));
  }
  const grouped = GROUPED_NUMBER.exec(compact);
  if (grouped === null) {
    return null;
  }
  const [, groupSeparator, decimalSeparator] = grouped;
  if (decimalSeparator !== undefined && decimalSeparator === groupSeparator) {
    return null;
  }
  const withoutGroups = compact.replaceAll(groupSeparator ?? '', '');
  return Number(
    decimalSeparator === undefined
      ? withoutGroups
      : withoutGroups.replace(decimalSeparator, '.'),
  );
}

export interface NumberRule {
  /** `positive` — больше 0, `non_negative` — 0 и больше. */
  readonly sign: 'positive' | 'non_negative';
  /** Только целые (цены в сум). */
  readonly integer?: boolean;
  /** Знаков после запятой (лишние округляются: шум float из Excel). */
  readonly scale?: number;
  readonly max: number;
}

function roundTo(value: number, scale: number): number {
  const factor = DECIMAL_BASE ** scale;
  return Math.round(value * factor) / factor;
}

export function readNumber(
  cell: XlsxCell,
  rule: NumberRule,
): CellOutcome<number | null> {
  if (isBlankCell(cell)) {
    return cellOk(null);
  }
  const error = formulaError<number | null>(cell);
  if (error !== null) {
    return error;
  }
  const raw =
    typeof cell === 'number'
      ? cell
      : typeof cell === 'string'
        ? parseNumberText(cell)
        : null;
  const value = { value: displayValue(cell) };
  if (raw === null || !Number.isFinite(raw)) {
    return cellFail(ImportIssueCode.InvalidNumber, value);
  }
  const number = roundTo(raw, rule.integer === true ? 0 : (rule.scale ?? 0));
  if (rule.integer === true && Math.abs(number - raw) > INTEGER_TOLERANCE) {
    return cellFail(ImportIssueCode.InvalidInteger, value);
  }
  if (rule.sign === 'positive' && number <= 0) {
    return cellFail(ImportIssueCode.MustBePositive, value);
  }
  if (number < 0) {
    return cellFail(ImportIssueCode.MustBeNonNegative, value);
  }
  if (number > rule.max) {
    return cellFail(ImportIssueCode.ValueTooLarge, { max: rule.max });
  }
  return cellOk(number);
}

const pad = (part: number, length: number) =>
  String(part).padStart(length, '0');

/** ISO-дата, если день, месяц и год образуют существующую дату в допустимом диапазоне. */
export function toIsoDate(
  year: number,
  month: number,
  day: number,
): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid =
    year >= IMPORT_DATE_YEARS.min &&
    year <= IMPORT_DATE_YEARS.max &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  return valid ? `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}` : null;
}

function dateFromSerial(serial: number): string | null {
  if (
    !Number.isInteger(serial) ||
    serial < 1 ||
    serial > EXCEL_MAX_SERIAL_DATE
  ) {
    return null;
  }
  const date = new Date(EXCEL_EPOCH_UTC_MS + serial * MS_PER_DAY);
  return toIsoDate(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
  );
}

function dateFromText(text: string): string | null {
  const dotted = DOTTED_DATE.exec(text);
  if (dotted !== null) {
    const [, day, month, year] = dotted;
    return toIsoDate(Number(year), Number(month), Number(day));
  }
  const iso = ISO_DATE.exec(text);
  if (iso !== null) {
    const [, year, month, day] = iso;
    return toIsoDate(Number(year), Number(month), Number(day));
  }
  return null;
}

/**
 * Дата (ISO `YYYY-MM-DD`). `9999-12-31` — заглушка «акции нет» из шаблона — даёт null,
 * как и пустая ячейка.
 */
export function readDate(cell: XlsxCell): CellOutcome<string | null> {
  if (isBlankCell(cell)) {
    return cellOk(null);
  }
  const error = formulaError<string | null>(cell);
  if (error !== null) {
    return error;
  }
  const iso =
    cell instanceof Date
      ? toIsoDate(
          cell.getUTCFullYear(),
          cell.getUTCMonth() + 1,
          cell.getUTCDate(),
        )
      : typeof cell === 'number'
        ? dateFromSerial(cell)
        : typeof cell === 'string'
          ? dateFromText(cell.trim())
          : null;
  if (iso === null) {
    return cellFail(ImportIssueCode.InvalidDate, {
      value: displayValue(cell),
    });
  }
  return cellOk(iso === NO_PROMO_SENTINEL_DATE ? null : iso);
}

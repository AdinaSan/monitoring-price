/**
 * Штрихкоды EAN/UPC (GS1). Каноническая форма для API (`docs/scan-contract.md`): EAN-8 — 8 цифр,
 * всё остальное — EAN-13 (13 цифр): UPC-A получает ведущий ноль, UPC-E разворачивается в UPC-A.
 */

/** Какие штрихкоды на упаковке распознаёт сканер. */
export const BARCODE_KINDS = ["ean_13", "ean_8", "upc_a", "upc_e"] as const;
export type BarcodeKind = (typeof BARCODE_KINDS)[number];

export const EAN_8_LENGTH = 8;
export const EAN_13_LENGTH = 13;
const UPC_A_LENGTH = 12;
const UPC_E_LENGTH = 8;

const DIGITS = /^\d+$/;
const NON_DIGITS = /\D/g;
const DECIMAL_BASE = 10;
const ODD_WEIGHT = 3;
/** UPC-E бывает только с системой нумерации 0 или 1. */
const UPC_E_NUMBER_SYSTEMS = ["0", "1"];
/** Ведущий ноль превращает UPC-A в EAN-13. */
const UPC_A_TO_EAN_13_PREFIX = "0";
/** Группы цифр в подписи: EAN-13 как на упаковке (4 780 012 104 233), EAN-8 — по четыре. */
const EAN_13_GROUPS = /^(\d)(\d{3})(\d{3})(\d{3})(\d{3})$/;
const EAN_8_GROUPS = /^(\d{4})(\d{4})$/;

export function digitsOnly(input: string): string {
  return input.replace(NON_DIGITS, "");
}

/** Контрольная цифра GS1 для кода без неё: справа налево веса 3, 1, 3, 1… */
export function gs1CheckDigit(body: string): number {
  let sum = 0;
  for (let index = 0; index < body.length; index += 1) {
    const digit = Number(body[body.length - 1 - index]);
    sum += index % 2 === 0 ? digit * ODD_WEIGHT : digit;
  }
  return (DECIMAL_BASE - (sum % DECIMAL_BASE)) % DECIMAL_BASE;
}

/** Код с дописанной контрольной цифрой (фикстуры, примеры). */
export function withCheckDigit(body: string): string {
  return `${body}${gs1CheckDigit(body)}`;
}

/** Последняя цифра кода совпадает с контрольной. */
export function hasValidCheckDigit(code: string): boolean {
  if (!DIGITS.test(code) || code.length < 2) return false;
  return gs1CheckDigit(code.slice(0, -1)) === Number(code.slice(-1));
}

/** Код в канонической форме API: 8 или 13 цифр с верной контрольной цифрой. */
export function isCanonicalEan(code: string): boolean {
  return (
    (code.length === EAN_8_LENGTH || code.length === EAN_13_LENGTH) && hasValidCheckDigit(code)
  );
}

/** Тело UPC-A (11 цифр без контрольной) из шести цифр UPC-E по последней из них. */
function upcEBody(numberSystem: string, x: string): string {
  const last = x.charAt(5);
  if (last === "0" || last === "1" || last === "2") {
    return `${numberSystem}${x.slice(0, 2)}${last}0000${x.slice(2, 5)}`;
  }
  if (last === "3") return `${numberSystem}${x.slice(0, 3)}00000${x.slice(3, 5)}`;
  if (last === "4") return `${numberSystem}${x.slice(0, 4)}00000${x.charAt(4)}`;
  return `${numberSystem}${x.slice(0, 5)}0000${last}`;
}

/** UPC-E (8 цифр) → UPC-A (12 цифр); `null`, если код не UPC-E или контрольная цифра не сходится. */
export function expandUpcE(code: string): string | null {
  if (code.length !== UPC_E_LENGTH || !DIGITS.test(code)) return null;
  const numberSystem = code.charAt(0);
  if (!UPC_E_NUMBER_SYSTEMS.includes(numberSystem)) return null;
  const body = upcEBody(numberSystem, code.slice(1, 7));
  const check = code.charAt(7);
  return gs1CheckDigit(body) === Number(check) ? `${body}${check}` : null;
}

/** Распознанный код → каноническая форма API; `null`, если код не того формата или битый. */
export function toCanonicalEan(raw: string, kind: BarcodeKind): string | null {
  const code = digitsOnly(raw);
  switch (kind) {
    case "ean_13":
      return code.length === EAN_13_LENGTH && hasValidCheckDigit(code) ? code : null;
    case "ean_8":
      return code.length === EAN_8_LENGTH && hasValidCheckDigit(code) ? code : null;
    case "upc_a":
      return code.length === UPC_A_LENGTH && hasValidCheckDigit(code)
        ? `${UPC_A_TO_EAN_13_PREFIX}${code}`
        : null;
    case "upc_e": {
      const upcA = expandUpcE(code);
      return upcA === null ? null : `${UPC_A_TO_EAN_13_PREFIX}${upcA}`;
    }
  }
}

/**
 * Штрихкод, введённый вручную (пробелы и дефисы допустимы): 8 цифр — EAN-8, 12 — UPC-A, 13 — EAN-13.
 * `null` — длина не та или контрольная цифра не сходится.
 */
export function parseManualEan(input: string): string | null {
  const code = digitsOnly(input);
  if (code.length === UPC_A_LENGTH) return toCanonicalEan(code, "upc_a");
  return isCanonicalEan(code) ? code : null;
}

/** Подпись штрихкода группами цифр, как на упаковке. */
export function formatEan(code: string): string {
  const groups = EAN_13_GROUPS.exec(code) ?? EAN_8_GROUPS.exec(code);
  return groups ? groups.slice(1).join(" ") : code;
}

const EAN8_LENGTH = 8;
const EAN13_LENGTH = 13;
const UPC_A_LENGTH = 12;
const RADIX = 10;
const ODD_WEIGHT = 3;
const EVEN_WEIGHT = 1;
const NON_DIGITS = /\D/g;
const DIGITS_ONLY = /^\d+$/;

/** Контрольная цифра GS1: веса 3/1 справа налево, начиная с цифры слева от контрольной. */
function gs1CheckDigit(body: string): number {
  let sum = 0;
  for (let offset = 0; offset < body.length; offset += 1) {
    const digit = Number(body[body.length - 1 - offset]);
    sum += digit * (offset % 2 === 0 ? ODD_WEIGHT : EVEN_WEIGHT);
  }
  return (RADIX - (sum % RADIX)) % RADIX;
}

/**
 * Штрихкод из пути запроса в канонической форме: только цифры, 8 (EAN-8) или 13 (EAN-13) знаков,
 * верная контрольная цифра GS1. Иначе `null` (422 `ean_invalid`). UPC-A и UPC-E клиент приводит
 * к EAN-13 сам (контракт сканера), поэтому 12 цифр здесь — ошибка.
 */
export function parseCanonicalEan(raw: string): string | null {
  if (!DIGITS_ONLY.test(raw)) return null;
  if (raw.length !== EAN8_LENGTH && raw.length !== EAN13_LENGTH) return null;
  const body = raw.slice(0, -1);
  return gs1CheckDigit(body) === Number(raw.slice(-1)) ? raw : null;
}

/**
 * Штрихкод SKU каталога к канонической форме для сравнения: нецифры (пробелы, дефисы) убираются,
 * UPC-A из импорта (12 цифр) получает ведущий ноль. Контрольная цифра не проверяется: коды
 * каталога бывают с ошибками, но совпадение по точному значению остаётся полезным.
 * Неподходящая длина или пустое значение — `null`.
 */
export function canonicalCatalogEan(raw: string | null): string | null {
  if (raw === null) return null;
  const digits = raw.replace(NON_DIGITS, '');
  if (digits.length === UPC_A_LENGTH) return `0${digits}`;
  if (digits.length === EAN8_LENGTH || digits.length === EAN13_LENGTH) {
    return digits;
  }
  return null;
}

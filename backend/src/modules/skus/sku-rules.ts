import {
  MANUAL_CODE_DIGITS,
  MANUAL_SKU_CODE_PREFIX,
  SKU_CODE_PATTERN,
  SKU_LIMITS,
} from './skus.constants';

const EAN_PATTERN = /^\d+$/;
const EAN_WEIGHT_HEAVY = 3;
const EAN_WEIGHT_LIGHT = 1;
const DECIMAL_BASE = 10;

/**
 * Штрихкод EAN-8 или EAN-13 с верной контрольной цифрой (GS1: цифры справа налево
 * от контрольной получают веса 3, 1, 3, …; сумма вместе с контрольной кратна 10).
 */
export function isValidEan(value: string): boolean {
  const lengths: readonly number[] = SKU_LIMITS.EAN_LENGTHS;
  if (!EAN_PATTERN.test(value) || !lengths.includes(value.length)) {
    return false;
  }
  const digits = Array.from(value, Number);
  const check = digits.pop() ?? 0;
  const sum = digits
    .reverse()
    .reduce(
      (total, digit, index) =>
        total + digit * (index % 2 === 0 ? EAN_WEIGHT_HEAVY : EAN_WEIGHT_LIGHT),
      0,
    );
  return (DECIMAL_BASE - (sum % DECIMAL_BASE)) % DECIMAL_BASE === check;
}

/** Ручной код по номеру из последовательности: 123 → `M-000123`. */
export function formatManualSkuCode(sequenceValue: number): string {
  return `${MANUAL_SKU_CODE_PREFIX}${String(sequenceValue).padStart(MANUAL_CODE_DIGITS, '0')}`;
}

export function isManualSkuCode(code: string): boolean {
  return code.toUpperCase().startsWith(MANUAL_SKU_CODE_PREFIX);
}

/** Код из SAP или xlsx: допустимые символы и не занимает пространство ручных кодов. */
export function isValidImportedCode(code: string): boolean {
  return (
    code.length <= SKU_LIMITS.CODE_MAX_LENGTH &&
    SKU_CODE_PATTERN.test(code) &&
    !isManualSkuCode(code)
  );
}

/** Фасовка задаётся парой «количество + единица» целиком или не задаётся совсем. */
export function isPackConsistent(
  packQty: number | null,
  packUnit: string | null,
): boolean {
  return (packQty === null) === (packUnit === null);
}

/**
 * «Спецификация» в выгрузке и эталоне («Товар к товару») — тип совпадения: нужен именно этот товар,
 * а не подсказка оператору (Q-47). Точный товар система ищет и так, поэтому такое значение
 * в «Что искать» не записывается, а уже записанное очищается при следующей загрузке.
 */
const EXACT_MATCH_MARKERS: ReadonlySet<string> = new Set(['товар к товару']);

export function isExactMatchMarker(spec: string | null | undefined): boolean {
  if (spec === null || spec === undefined) return false;
  return EXACT_MATCH_MARKERS.has(
    spec.trim().replace(/\s+/g, ' ').toLocaleLowerCase('ru'),
  );
}

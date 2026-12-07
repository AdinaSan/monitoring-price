import { E164_PHONE_PATTERN } from '../../database/schema/constraints';

/*
 * Нормализация телефонов к E.164 (`+998901234567`). Одна функция и для номера, который вводит
 * офис при создании оператора, и для номера из контакта Telegram, который присылает бот:
 * сверка «номер совпал» сравнивает уже нормализованные строки.
 */

/** Код страны Узбекистана: номера без кода считаются местными. */
export const UZ_COUNTRY_CODE = '998';

/** Длина национального номера Узбекистана (код оператора + абонент): `90 123 45 67`. */
export const UZ_NATIONAL_NUMBER_LENGTH = 9;

/** Старый внутренний префикс междугородней связи: `8 90 123 45 67`. */
const UZ_TRUNK_PREFIX = '8';

/** Международный префикс вместо `+`: `00998…`. */
const INTERNATIONAL_CALL_PREFIX = '00';

const PLUS = '+';

/** Разделители, которые люди ставят в номерах: пробелы (включая неразрывные — `\s`), дефисы, скобки, точки. */
const SEPARATORS = /[\s\-().]/g;
const DIGITS_ONLY = /^\d+$/;
const E164 = new RegExp(E164_PHONE_PATTERN);

function withCountryCode(digits: string): string {
  if (digits.length === UZ_NATIONAL_NUMBER_LENGTH) {
    return `${UZ_COUNTRY_CODE}${digits}`;
  }
  if (
    digits.length === UZ_NATIONAL_NUMBER_LENGTH + UZ_TRUNK_PREFIX.length &&
    digits.startsWith(UZ_TRUNK_PREFIX)
  ) {
    return `${UZ_COUNTRY_CODE}${digits.slice(UZ_TRUNK_PREFIX.length)}`;
  }
  return digits;
}

/**
 * Номер в E.164 или `null`, если это не телефон.
 *
 * - `+998 (90) 123-45-67`, `00998901234567`, `998901234567` → `+998901234567`;
 * - местный номер без кода страны (`90 123 45 67`, `8 90 123 45 67`) → `+998…`;
 * - номер с другим кодом страны остаётся как есть: `+7 916 123 45 67` → `+79161234567`.
 */
export function normalizePhone(input: string): string | null {
  const compact = input.trim().replace(SEPARATORS, '');
  let digits: string;
  if (compact.startsWith(PLUS)) {
    digits = compact.slice(PLUS.length);
  } else if (compact.startsWith(INTERNATIONAL_CALL_PREFIX)) {
    digits = compact.slice(INTERNATIONAL_CALL_PREFIX.length);
  } else {
    digits = withCountryCode(compact);
  }
  if (!DIGITS_ONLY.test(digits)) {
    return null;
  }
  const phone = `${PLUS}${digits}`;
  return E164.test(phone) ? phone : null;
}

/** Совпадают ли два номера после нормализации (невалидный номер не совпадает ни с чем). */
export function samePhone(left: string, right: string): boolean {
  const a = normalizePhone(left);
  return a !== null && a === normalizePhone(right);
}

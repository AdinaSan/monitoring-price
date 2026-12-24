import { BASKET_LIMITS } from '../baskets.constants';

/** Код, если из названия не получилось ни одной латинской буквы или цифры. */
const FALLBACK_CODE = 'BASKET';
/** Перед кодом, который начался бы с цифры (код начинается с буквы). */
const LETTER_PREFIX = 'B';
/** Место под суффикс `_NN`, которым код делается уникальным. */
const SUFFIX_RESERVE = 4;
const BASE_MAX_LENGTH = BASKET_LIMITS.CODE_MAX_LENGTH - SUFFIX_RESERVE;

/** Кириллица и буквы нового узбекского алфавита → латиница кода. */
const TRANSLITERATION: Readonly<Record<string, string>> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'e',
  ж: 'zh',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'sch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
  ў: 'o',
  қ: 'q',
  ғ: 'g',
  ҳ: 'h',
  ö: 'o',
  ğ: 'g',
  ş: 's',
  ç: 'c',
  ü: 'u',
  ı: 'i',
};

/** Основа кода из названия: латиница в верхнем регистре, цифры и `_`. */
export function basketCodeBase(name: string): string {
  const latin = name
    .toLowerCase()
    .replace(/./gu, (char) => TRANSLITERATION[char] ?? char);
  const code = latin
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, BASE_MAX_LENGTH)
    .replace(/_+$/, '');
  if (code === '') return FALLBACK_CODE;
  return /^[A-Z]/.test(code)
    ? code
    : `${LETTER_PREFIX}${code}`.slice(0, BASE_MAX_LENGTH);
}

/** Свободный код: основа, а если занята — `ОСНОВА_2`, `ОСНОВА_3`… */
export function freeBasketCode(
  base: string,
  taken: ReadonlySet<string>,
): string {
  if (!taken.has(base)) return base;
  let index = 2;
  while (taken.has(`${base}_${index}`)) index += 1;
  return `${base}_${index}`;
}

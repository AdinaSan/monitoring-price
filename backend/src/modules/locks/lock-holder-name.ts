const NAME_SEPARATOR = /\s+/;
const INITIAL_SUFFIX = '.';

/**
 * Имя держателя блокировки для других операторов (макет StateBusy: «Шахзод Р.»): первое слово
 * полностью, второе — инициалом; контакты не раскрываются. Одно слово — как есть.
 */
export function lockHolderName(fullName: string): string {
  const [first, second] = fullName.trim().split(NAME_SEPARATOR);
  if (first === undefined || first.length === 0) {
    return fullName.trim();
  }
  const initial = second?.charAt(0);
  return initial === undefined || initial.length === 0
    ? first
    : `${first} ${initial}${INITIAL_SUFFIX}`;
}

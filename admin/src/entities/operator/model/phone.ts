const COUNTRY_CODE = "998";
const LOCAL_DIGITS = 9;
/** Группы цифр после кода страны: «90 123 45 67». */
const GROUPS = [2, 3, 2, 2] as const;
export const PHONE_PREFIX = `+${COUNTRY_CODE}`;

/** Цифры номера без кода страны (до 9): допускает вставку в любом виде — `+998 90…`, `998 90…`, `90…`. */
export function localDigits(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (raw.trim().startsWith("+") || digits.length > LOCAL_DIGITS) {
    if (digits.startsWith(COUNTRY_CODE)) digits = digits.slice(COUNTRY_CODE.length);
  }
  return digits.slice(0, LOCAL_DIGITS);
}

/** Маска ввода: `+998 90 123 45 67`; пустой ввод — пустая строка (видна подсказка в поле). */
export function maskPhone(raw: string): string {
  const digits = localDigits(raw);
  if (digits === "") return "";
  const parts: string[] = [];
  let offset = 0;
  for (const size of GROUPS) {
    const part = digits.slice(offset, offset + size);
    if (part === "") break;
    parts.push(part);
    offset += size;
  }
  return `${PHONE_PREFIX} ${parts.join(" ")}`;
}

/** Номер введён целиком. */
export function isCompletePhone(raw: string): boolean {
  return localDigits(raw).length === LOCAL_DIGITS;
}

/** E.164 для API: `+998901234567`. */
export function toE164(raw: string): string {
  return `${PHONE_PREFIX}${localDigits(raw)}`;
}

/** Показ номера из API в списке: `+998 90 123 45 67`; нестандартный номер — как есть. */
export function formatPhone(e164: string): string {
  return isCompletePhone(e164) ? maskPhone(e164) : e164;
}

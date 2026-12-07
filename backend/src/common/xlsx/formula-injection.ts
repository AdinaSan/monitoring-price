import { FORMULA_ESCAPE_PREFIX, FORMULA_TRIGGER_CHARS } from './xlsx.constants';

/**
 * Строка, которую Excel принял бы за формулу (`=1+1`, `+7…`, `-…`, `@SUM(…)`), получает
 * ведущий апостроф и остаётся текстом (защита от формула-инъекции при выгрузке).
 */
export function escapeFormula(value: string): string {
  const first = value.charAt(0);
  return FORMULA_TRIGGER_CHARS.some((trigger) => trigger === first)
    ? `${FORMULA_ESCAPE_PREFIX}${value}`
    : value;
}

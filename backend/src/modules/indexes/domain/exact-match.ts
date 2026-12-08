import { FormulaField } from '../../metrics/formula';
import type { PiRow } from '../../pi/domain/pi-rows';

/**
 * Фильтр «только точные совпадения» (ТЗ, раздел 6, правило «Аналог»): цена аналога не идёт
 * ни в PI, ни в медиану. Строка остаётся — SKU виден в «найдено N из M» как не найденный.
 */
export function exactMatchesOnly(rows: readonly PiRow[]): PiRow[] {
  return rows.map((row) =>
    row.values[FormulaField.IsAnalog] === true
      ? {
          ...row,
          values: {
            ...row.values,
            [FormulaField.CompetitorPrice]: null,
            [FormulaField.Found]: false,
          },
        }
      : row,
  );
}

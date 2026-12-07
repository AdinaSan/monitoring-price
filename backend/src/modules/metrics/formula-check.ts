import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { FormulaCatalog, FormulaCheck } from './dto/formula-check.dto';
import {
  FIELD_DESCRIPTIONS,
  FUNCTION_DESCRIPTIONS,
} from './defaults/formula-catalog';
import {
  compileFormula,
  type CompiledFormula,
  FORMULA_FIELD_TYPES,
  FormulaError,
  FormulaField,
  FormulaFunction,
  formulaToExcel,
  FUNCTION_SPECS,
} from './formula';

/** Пример диапазонов для подсказки «как это будет в Excel»: поля по столбцам A, B, …, строки 2–101. */
const SAMPLE_FIRST_ROW = 2;
const SAMPLE_LAST_ROW = 101;
const FIRST_COLUMN_CODE = 'A'.charCodeAt(0);
const FIELD_ORDER = Object.values(FormulaField);

function sampleRange(field: FormulaField): string {
  const column = String.fromCharCode(
    FIRST_COLUMN_CODE + FIELD_ORDER.indexOf(field),
  );
  return [
    '$',
    column,
    '$',
    SAMPLE_FIRST_ROW,
    ':$',
    column,
    '$',
    SAMPLE_LAST_ROW,
  ].join('');
}

/** Разбор формулы для сохранения: ошибка — 422 `METRIC_FORMULA_INVALID` с причиной и позицией. */
export function compileOrThrow(formula: string): CompiledFormula {
  try {
    return compileFormula(formula);
  } catch (error) {
    if (error instanceof FormulaError) {
      throw new DomainException(ErrorCode.METRIC_FORMULA_INVALID, {
        ...error.details,
      });
    }
    throw error;
  }
}

/** Проверка без сохранения — для подсветки в редакторе. */
export function checkFormula(formula: string): FormulaCheck {
  try {
    const compiled = compileFormula(formula);
    return {
      valid: true,
      issue: null,
      fields: [...compiled.fields],
      excel: formulaToExcel(compiled, {
        field: sampleRange,
        rows: sampleRange(FormulaField.OurPrice),
      }),
    };
  } catch (error) {
    if (error instanceof FormulaError) {
      return { valid: false, issue: error.details, fields: [], excel: null };
    }
    throw error;
  }
}

export function formulaCatalog(): FormulaCatalog {
  return {
    fields: FIELD_ORDER.map((name) => ({
      name,
      type: FORMULA_FIELD_TYPES[name],
      description: FIELD_DESCRIPTIONS[name],
    })),
    functions: Object.values(FormulaFunction).map((name) => ({
      name,
      kind: FUNCTION_SPECS[name].kind,
      min_args: FUNCTION_SPECS[name].minArgs,
      max_args: FUNCTION_SPECS[name].maxArgs,
      description: FUNCTION_DESCRIPTIONS[name],
    })),
  };
}

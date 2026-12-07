import {
  BinaryOperator,
  COMPARISON_OPERATORS,
  type FormulaNode,
} from './formula-ast';
import { numericFieldsOf, type CompiledFormula } from './formula-compile';
import {
  FORMULA_FIELD_TYPES,
  FormulaFieldType,
  type FormulaRow,
  type FormulaValue,
} from './formula-fields';
import { FormulaFunction } from './formula-functions';
import { aggregate } from './formula-aggregates';
import { roundHalfAwayFromZero, toBoolean, toNumber } from './formula-values';

/**
 * Значение метрики по строкам группы (например, все SKU одного конкурента). `null` — посчитать нельзя
 * (деление на ноль, нет строк для среднего/медианы/минимума); в Excel это ошибка, ячейка пуста (`IFERROR`).
 *
 * Правила совпадают с формулой Excel из `formulaToExcel`:
 * - логическое поле без значения — ЛОЖЬ (пустая ячейка в Excel);
 * - строка не входит в агрегат, если пусто любое числовое поле, которое агрегат читает (`ISNUMBER`);
 * - ошибка (деление на ноль) в строке агрегата или вне его — пустой результат всей формулы.
 */
export function evaluateFormula(
  formula: CompiledFormula,
  rows: readonly FormulaRow[],
): number | null {
  return toNumber(evaluate(formula.ast, { rows, row: null }));
}

interface Scope {
  rows: readonly FormulaRow[];
  /** Текущая строка внутри агрегата; вне агрегата — `null`. */
  row: FormulaRow | null;
}

function evaluate(node: FormulaNode, scope: Scope): FormulaValue {
  switch (node.kind) {
    case 'number':
    case 'boolean':
      return node.value;
    case 'field': {
      const value = scope.row?.[node.field] ?? null;
      if (FORMULA_FIELD_TYPES[node.field] === FormulaFieldType.Boolean)
        return toBoolean(value) ?? false;
      return value;
    }
    case 'negate': {
      const value = toNumber(evaluate(node.operand, scope));
      return value === null ? null : -value;
    }
    case 'binary':
      return binary(
        node.operator,
        evaluate(node.left, scope),
        evaluate(node.right, scope),
      );
    case 'call':
      return call(node.fn, node.args, scope);
  }
}

function binary(
  operator: BinaryOperator,
  leftValue: FormulaValue,
  rightValue: FormulaValue,
): FormulaValue {
  const left = toNumber(leftValue);
  const right = toNumber(rightValue);
  if (left === null || right === null) return null;
  if (COMPARISON_OPERATORS.has(operator)) return compare(operator, left, right);
  switch (operator) {
    case BinaryOperator.Add:
      return left + right;
    case BinaryOperator.Subtract:
      return left - right;
    case BinaryOperator.Multiply:
      return left * right;
    default:
      return right === 0 ? null : left / right;
  }
}

function compare(
  operator: BinaryOperator,
  left: number,
  right: number,
): boolean {
  switch (operator) {
    case BinaryOperator.Equal:
      return left === right;
    case BinaryOperator.NotEqual:
      return left !== right;
    case BinaryOperator.Less:
      return left < right;
    case BinaryOperator.LessOrEqual:
      return left <= right;
    case BinaryOperator.Greater:
      return left > right;
    default:
      return left >= right;
  }
}

function call(
  fn: FormulaFunction,
  args: readonly FormulaNode[],
  scope: Scope,
): FormulaValue {
  const arg = (index: number) => {
    const node = args[index];
    return node ? evaluate(node, scope) : null;
  };
  switch (fn) {
    case FormulaFunction.If: {
      const condition = toBoolean(arg(0));
      if (condition === null) return null;
      return condition ? arg(1) : arg(2);
    }
    case FormulaFunction.Round: {
      const value = toNumber(arg(0));
      const digits = toNumber(arg(1));
      return value === null || digits === null
        ? null
        : roundHalfAwayFromZero(value, digits);
    }
    case FormulaFunction.Abs: {
      const value = toNumber(arg(0));
      return value === null ? null : Math.abs(value);
    }
    case FormulaFunction.And:
    case FormulaFunction.Or: {
      const values = args.map((_, index) => toBoolean(arg(index)));
      if (values.some((value) => value === null)) return null;
      return fn === FormulaFunction.And
        ? values.every(Boolean)
        : values.some(Boolean);
    }
    case FormulaFunction.Na:
      return null;
    case FormulaFunction.Not: {
      const value = toBoolean(arg(0));
      return value === null ? null : !value;
    }
    default:
      return aggregateCall(fn, args, scope);
  }
}

function aggregateCall(
  fn: FormulaFunction,
  args: readonly FormulaNode[],
  scope: Scope,
): FormulaValue {
  const [valueNode, filterNode] =
    fn === FormulaFunction.Count ? [undefined, args[0]] : args;
  const guards = args.flatMap((node) => numericFieldsOf(node));
  const values: number[] = [];
  for (const row of scope.rows) {
    if (guards.some((field) => typeof row[field] !== 'number')) continue;
    const rowScope = { rows: scope.rows, row };
    if (filterNode) {
      const passes = toBoolean(evaluate(filterNode, rowScope));
      if (passes === null) return null;
      if (!passes) continue;
    }
    const value = valueNode ? toNumber(evaluate(valueNode, rowScope)) : 1;
    if (value === null) return null;
    values.push(value);
  }
  return aggregate(fn, values);
}

import type { FormulaNode } from './formula-ast';
import {
  FORMULA_FIELD_TYPES,
  FormulaFieldType,
  type FormulaField,
} from './formula-fields';
import { parseFormula } from './formula-parser';
import { validateFormula } from './formula-validator';

/** Проверенная формула: дерево и поля, которые она читает. */
export interface CompiledFormula {
  source: string;
  ast: FormulaNode;
  fields: readonly FormulaField[];
}

/** Разбор и проверка; при ошибке — `FormulaError` с причиной и позицией. */
export function compileFormula(source: string): CompiledFormula {
  const ast = parseFormula(source);
  validateFormula(ast);
  return { source, ast, fields: [...fieldsOf(ast)] };
}

export function fieldsOf(
  node: FormulaNode,
  out = new Set<FormulaField>(),
): Set<FormulaField> {
  switch (node.kind) {
    case 'field':
      out.add(node.field);
      break;
    case 'negate':
      fieldsOf(node.operand, out);
      break;
    case 'binary':
      fieldsOf(node.left, out);
      fieldsOf(node.right, out);
      break;
    case 'call':
      for (const arg of node.args) fieldsOf(arg, out);
      break;
    default:
      break;
  }
  return out;
}

/**
 * Числовые поля выражения: строка, где пусто хоть одно числовое поле агрегата (в значении или условии),
 * в агрегат не входит — одинаково в расчёте бэкенда и в формуле Excel (`ISNUMBER`).
 */
export function numericFieldsOf(node: FormulaNode): FormulaField[] {
  return [...fieldsOf(node)].filter(
    (field) => FORMULA_FIELD_TYPES[field] === FormulaFieldType.Number,
  );
}

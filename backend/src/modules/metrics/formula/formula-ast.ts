import type { FormulaField } from './formula-fields';
import type { FormulaFunction } from './formula-functions';

export enum BinaryOperator {
  Add = '+',
  Subtract = '-',
  Multiply = '*',
  Divide = '/',
  Equal = '=',
  NotEqual = '<>',
  Less = '<',
  LessOrEqual = '<=',
  Greater = '>',
  GreaterOrEqual = '>=',
}

export const COMPARISON_OPERATORS: ReadonlySet<BinaryOperator> = new Set([
  BinaryOperator.Equal,
  BinaryOperator.NotEqual,
  BinaryOperator.Less,
  BinaryOperator.LessOrEqual,
  BinaryOperator.Greater,
  BinaryOperator.GreaterOrEqual,
]);

export type FormulaNode =
  | { kind: 'number'; value: number; position: number }
  | { kind: 'boolean'; value: boolean; position: number }
  | { kind: 'field'; field: FormulaField; position: number }
  | { kind: 'negate'; operand: FormulaNode; position: number }
  | {
      kind: 'binary';
      operator: BinaryOperator;
      left: FormulaNode;
      right: FormulaNode;
      position: number;
    }
  | {
      kind: 'call';
      fn: FormulaFunction;
      args: FormulaNode[];
      position: number;
    };

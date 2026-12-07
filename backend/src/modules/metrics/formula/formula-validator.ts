import type { FormulaNode } from './formula-ast';
import { FormulaIssue, formulaError } from './formula-error';
import { FUNCTION_SPECS, isAggregate } from './formula-functions';

/**
 * Смысловая проверка дерева: число аргументов, поля строки только внутри агрегата, агрегаты не
 * вложены друг в друга, хотя бы один агрегат есть (метрика считается по набору строк).
 */
export function validateFormula(root: FormulaNode): void {
  if (!visit(root, false))
    throw formulaError(FormulaIssue.NoAggregate, root.position);
}

/** Возвращает, встретился ли агрегат в поддереве. */
function visit(node: FormulaNode, inAggregate: boolean): boolean {
  switch (node.kind) {
    case 'number':
    case 'boolean':
      return false;
    case 'field':
      if (!inAggregate) {
        throw formulaError(
          FormulaIssue.FieldOutsideAggregate,
          node.position,
          node.field,
        );
      }
      return false;
    case 'negate':
      return visit(node.operand, inAggregate);
    case 'binary': {
      const left = visit(node.left, inAggregate);
      const right = visit(node.right, inAggregate);
      return left || right;
    }
    case 'call': {
      const spec = FUNCTION_SPECS[node.fn];
      const count = node.args.length;
      if (
        count < spec.minArgs ||
        (spec.maxArgs !== null && count > spec.maxArgs)
      ) {
        throw formulaError(FormulaIssue.ArgumentCount, node.position, node.fn);
      }
      const aggregate = isAggregate(node.fn);
      if (aggregate && inAggregate) {
        throw formulaError(
          FormulaIssue.NestedAggregate,
          node.position,
          node.fn,
        );
      }
      let found = aggregate;
      for (const arg of node.args)
        found = visit(arg, inAggregate || aggregate) || found;
      return found;
    }
  }
}

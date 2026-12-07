import type { FormulaNode } from './formula-ast';
import { numericFieldsOf, type CompiledFormula } from './formula-compile';
import type { FormulaField } from './formula-fields';
import { FormulaFunction } from './formula-functions';

/** Где на листе лежат данные группы строк (например, `$M$4:$M$104` для цены конкурента). */
export interface ExcelRefs {
  /** Диапазон столбца поля по строкам группы. */
  field: (field: FormulaField) => string;
  /** Любой диапазон по строкам группы — для `COUNT()` без условия. */
  rows: string;
}

/**
 * Та же формула живой формулой Excel (без `=`), по тем же правилам, что `evaluateFormula`: агрегат —
 * `AGG(IF(условие*ISNUMBER(поле)…, значение))`, ошибка — пустая ячейка (`IFERROR`). Формулу записывают
 * как формулу массива (в Excel 365 работает и как обычная).
 */
export function formulaToExcel(
  formula: CompiledFormula,
  refs: ExcelRefs,
): string {
  return `IFERROR(${toExcel(formula.ast, refs)},"")`;
}

function toExcel(node: FormulaNode, refs: ExcelRefs): string {
  switch (node.kind) {
    case 'number':
      return String(node.value);
    case 'boolean':
      return node.value ? 'TRUE' : 'FALSE';
    case 'field':
      return refs.field(node.field);
    case 'negate':
      return `(-${toExcel(node.operand, refs)})`;
    case 'binary':
      return `(${toExcel(node.left, refs)}${node.operator}${toExcel(node.right, refs)})`;
    case 'call':
      return call(node.fn, node.args, refs);
  }
}

function call(
  fn: FormulaFunction,
  args: readonly FormulaNode[],
  refs: ExcelRefs,
): string {
  const parts = args.map((arg) => toExcel(arg, refs));
  switch (fn) {
    case FormulaFunction.If:
    case FormulaFunction.Round:
    case FormulaFunction.Abs:
      return `${fn}(${parts.join(',')})`;
    // AND/OR/NOT Excel сворачивают массив в одно значение — внутри агрегата нужны поэлементные формы.
    case FormulaFunction.And:
      return `(${parts.map((part) => `(${part}<>0)`).join('*')}=1)`;
    case FormulaFunction.Or:
      return `(${parts.map((part) => `(${part}<>0)`).join('+')}>0)`;
    case FormulaFunction.Not:
      return `(${parts.join('')}=0)`;
    case FormulaFunction.Na:
      return 'NA()';
    default:
      return aggregate(fn, args, refs);
  }
}

function aggregate(
  fn: FormulaFunction,
  args: readonly FormulaNode[],
  refs: ExcelRefs,
): string {
  const [valueNode, filterNode] =
    fn === FormulaFunction.Count ? [undefined, args[0]] : args;
  const guards = [...new Set(args.flatMap((arg) => numericFieldsOf(arg)))];
  const terms = [
    ...(filterNode ? [`(${toExcel(filterNode, refs)}<>0)`] : []),
    ...guards.map((field) => `ISNUMBER(${refs.field(field)})`),
  ];
  const condition = terms.length > 0 ? terms.join('*') : `ROW(${refs.rows})>0`;
  const count = `SUM(IF(${condition},1,0))`;
  if (!valueNode) return count;
  const values = `IF(${condition},${toExcel(valueNode, refs)})`;
  if (fn === FormulaFunction.Min || fn === FormulaFunction.Max) {
    // MIN/MAX пустого набора в Excel дают 0, а не ошибку; NA() делает их пустыми, как в расчёте.
    return `IF(${count}=0,NA(),${fn}(${values}))`;
  }
  return `${fn}(${values})`;
}

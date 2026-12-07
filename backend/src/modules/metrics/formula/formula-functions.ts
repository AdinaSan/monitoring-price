/** Функции формул метрик: агрегаты считают по строкам группы, скалярные — над значениями. */
export enum FormulaFunction {
  Sum = 'SUM',
  Average = 'AVERAGE',
  Median = 'MEDIAN',
  Min = 'MIN',
  Max = 'MAX',
  Count = 'COUNT',
  If = 'IF',
  Round = 'ROUND',
  Abs = 'ABS',
  And = 'AND',
  Or = 'OR',
  Not = 'NOT',
  /** Нет значения: результат пуст (в Excel — `NA()`, ячейка пуста через `IFERROR`). */
  Na = 'NA',
}

export enum FunctionKind {
  Aggregate = 'aggregate',
  Scalar = 'scalar',
}

export interface FunctionSpec {
  kind: FunctionKind;
  minArgs: number;
  /** `null` — без верхней границы. */
  maxArgs: number | null;
}

/**
 * Агрегат: `SUM(выражение[, условие])` — первое — значение по строке, второе — фильтр строк.
 * `COUNT([условие])` — число строк, где условие истинно.
 */
export const FUNCTION_SPECS: Readonly<Record<FormulaFunction, FunctionSpec>> = {
  [FormulaFunction.Sum]: {
    kind: FunctionKind.Aggregate,
    minArgs: 1,
    maxArgs: 2,
  },
  [FormulaFunction.Average]: {
    kind: FunctionKind.Aggregate,
    minArgs: 1,
    maxArgs: 2,
  },
  [FormulaFunction.Median]: {
    kind: FunctionKind.Aggregate,
    minArgs: 1,
    maxArgs: 2,
  },
  [FormulaFunction.Min]: {
    kind: FunctionKind.Aggregate,
    minArgs: 1,
    maxArgs: 2,
  },
  [FormulaFunction.Max]: {
    kind: FunctionKind.Aggregate,
    minArgs: 1,
    maxArgs: 2,
  },
  [FormulaFunction.Count]: {
    kind: FunctionKind.Aggregate,
    minArgs: 0,
    maxArgs: 1,
  },
  [FormulaFunction.If]: { kind: FunctionKind.Scalar, minArgs: 3, maxArgs: 3 },
  [FormulaFunction.Round]: {
    kind: FunctionKind.Scalar,
    minArgs: 2,
    maxArgs: 2,
  },
  [FormulaFunction.Abs]: { kind: FunctionKind.Scalar, minArgs: 1, maxArgs: 1 },
  [FormulaFunction.And]: {
    kind: FunctionKind.Scalar,
    minArgs: 1,
    maxArgs: null,
  },
  [FormulaFunction.Or]: {
    kind: FunctionKind.Scalar,
    minArgs: 1,
    maxArgs: null,
  },
  [FormulaFunction.Not]: { kind: FunctionKind.Scalar, minArgs: 1, maxArgs: 1 },
  [FormulaFunction.Na]: { kind: FunctionKind.Scalar, minArgs: 0, maxArgs: 0 },
};

const FUNCTION_NAMES: ReadonlySet<string> = new Set(
  Object.values(FormulaFunction),
);

export function isFormulaFunction(name: string): name is FormulaFunction {
  return FUNCTION_NAMES.has(name);
}

export function isAggregate(fn: FormulaFunction): boolean {
  return FUNCTION_SPECS[fn].kind === FunctionKind.Aggregate;
}

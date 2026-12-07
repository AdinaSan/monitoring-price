/** Почему формула не принята — код для интерфейса (подсветка и текст на 3 языках). */
export enum FormulaIssue {
  Empty = 'empty',
  TooLong = 'too_long',
  UnexpectedCharacter = 'unexpected_character',
  UnexpectedToken = 'unexpected_token',
  UnexpectedEnd = 'unexpected_end',
  UnknownName = 'unknown_name',
  UnknownFunction = 'unknown_function',
  ArgumentCount = 'argument_count',
  FieldOutsideAggregate = 'field_outside_aggregate',
  NestedAggregate = 'nested_aggregate',
  NoAggregate = 'no_aggregate',
  TooDeep = 'too_deep',
}

export interface FormulaIssueDetails {
  issue: FormulaIssue;
  /** Позиция символа в формуле (с 0), где найдена проблема. */
  position: number;
  /** Имя поля, функции или текст токена, если есть. */
  token: string | null;
}

/** Ошибка разбора или проверки формулы; сервис справочника превращает её в `METRIC_FORMULA_INVALID`. */
export class FormulaError extends Error {
  constructor(readonly details: FormulaIssueDetails) {
    super(`${details.issue} at ${String(details.position)}`);
    this.name = 'FormulaError';
  }
}

export function formulaError(
  issue: FormulaIssue,
  position: number,
  token: string | null = null,
): FormulaError {
  return new FormulaError({ issue, position, token });
}

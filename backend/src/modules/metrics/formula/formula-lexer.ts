import { FormulaIssue, formulaError } from './formula-error';

export enum TokenType {
  Number = 'number',
  Name = 'name',
  Operator = 'operator',
  LeftParen = '(',
  RightParen = ')',
  Comma = ',',
  End = 'end',
}

export interface Token {
  type: TokenType;
  text: string;
  position: number;
}

/** Предел длины формулы: защищает разбор от огромного ввода. */
export const FORMULA_MAX_LENGTH = 2000;

/** Двухсимвольные операторы проверяются раньше односимвольных. */
const OPERATORS = [
  '<=',
  '>=',
  '<>',
  '+',
  '-',
  '*',
  '/',
  '=',
  '<',
  '>',
] as const;
const NUMBER = /^\d+(\.\d+)?/;
const NAME = /^[A-Za-z_][A-Za-z0-9_]*/;
const SPACE = /\s/;
/** Разделитель аргументов: `,` как в английском Excel и `;` как в русском. */
const ARGUMENT_SEPARATORS = new Set([',', ';']);

/** Токены формулы в стиле Excel; `eval` и регулярные выражения над всей строкой не используются. */
export function tokenize(source: string): Token[] {
  if (source.length > FORMULA_MAX_LENGTH)
    throw formulaError(FormulaIssue.TooLong, FORMULA_MAX_LENGTH);
  const tokens: Token[] = [];
  let position = 0;
  while (position < source.length) {
    const char = source.charAt(position);
    if (SPACE.test(char)) {
      position += 1;
      continue;
    }
    const rest = source.slice(position);
    const token = readToken(rest, char, position);
    tokens.push(token);
    position += token.text.length;
  }
  tokens.push({ type: TokenType.End, text: '', position: source.length });
  return tokens;
}

function readToken(rest: string, char: string, position: number): Token {
  const number = NUMBER.exec(rest);
  if (number) return { type: TokenType.Number, text: number[0], position };
  const name = NAME.exec(rest);
  if (name) return { type: TokenType.Name, text: name[0], position };
  if (char === '(') return { type: TokenType.LeftParen, text: char, position };
  if (char === ')') return { type: TokenType.RightParen, text: char, position };
  if (ARGUMENT_SEPARATORS.has(char))
    return { type: TokenType.Comma, text: char, position };
  const operator = OPERATORS.find((item) => rest.startsWith(item));
  if (operator) return { type: TokenType.Operator, text: operator, position };
  throw formulaError(FormulaIssue.UnexpectedCharacter, position, char);
}

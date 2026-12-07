import { BinaryOperator, type FormulaNode } from './formula-ast';
import { FormulaIssue, formulaError } from './formula-error';
import { isFormulaField } from './formula-fields';
import { isFormulaFunction } from './formula-functions';
import { TokenType, tokenize, type Token } from './formula-lexer';

/** Предел вложенности: защита от переполнения стека на патологическом вводе. */
const MAX_DEPTH = 64;
const LITERALS: Readonly<Record<string, boolean>> = {
  TRUE: true,
  FALSE: false,
};
const BINARY_OPERATORS: ReadonlyMap<string, BinaryOperator> = new Map(
  Object.values(BinaryOperator).map((operator) => [operator, operator]),
);
/** Уровни приоритета снизу вверх: сравнение, сложение, умножение. */
const LEVELS: readonly (readonly BinaryOperator[])[] = [
  [
    BinaryOperator.Equal,
    BinaryOperator.NotEqual,
    BinaryOperator.Less,
    BinaryOperator.LessOrEqual,
    BinaryOperator.Greater,
    BinaryOperator.GreaterOrEqual,
  ],
  [BinaryOperator.Add, BinaryOperator.Subtract],
  [BinaryOperator.Multiply, BinaryOperator.Divide],
];

/**
 * Разбор формулы рекурсивным спуском в дерево. Имена функций и полей без учёта регистра у функций
 * (`sum` = `SUM`), поля — строчными, как в справочнике полей.
 */
export function parseFormula(source: string): FormulaNode {
  const parser = new Parser(tokenize(source));
  if (parser.peek().type === TokenType.End)
    throw formulaError(FormulaIssue.Empty, 0);
  const node = parser.expression(0, 0);
  parser.expect(TokenType.End);
  return node;
}

class Parser {
  private index = 0;

  constructor(private readonly tokens: readonly Token[]) {}

  peek(): Token {
    const token =
      this.tokens[this.index] ?? this.tokens[this.tokens.length - 1];
    if (!token) throw formulaError(FormulaIssue.UnexpectedEnd, 0);
    return token;
  }

  private next(): Token {
    const token = this.peek();
    if (token.type !== TokenType.End) this.index += 1;
    return token;
  }

  expect(type: TokenType): Token {
    const token = this.peek();
    if (token.type !== type) throw unexpected(token);
    return this.next();
  }

  expression(level: number, depth: number): FormulaNode {
    if (depth > MAX_DEPTH)
      throw formulaError(FormulaIssue.TooDeep, this.peek().position);
    const operators = LEVELS[level];
    if (!operators) return this.unary(depth);
    let left = this.expression(level + 1, depth + 1);
    for (;;) {
      const token = this.peek();
      const operator =
        token.type === TokenType.Operator
          ? BINARY_OPERATORS.get(token.text)
          : undefined;
      if (operator === undefined || !operators.includes(operator)) return left;
      this.next();
      const right = this.expression(level + 1, depth + 1);
      left = {
        kind: 'binary',
        operator,
        left,
        right,
        position: token.position,
      };
    }
  }

  private unary(depth: number): FormulaNode {
    const token = this.peek();
    if (
      token.type === TokenType.Operator &&
      (token.text === '-' || token.text === '+')
    ) {
      this.next();
      const operand = this.unary(depth + 1);
      return token.text === '-'
        ? { kind: 'negate', operand, position: token.position }
        : operand;
    }
    return this.primary(depth);
  }

  private primary(depth: number): FormulaNode {
    const token = this.next();
    switch (token.type) {
      case TokenType.Number:
        return {
          kind: 'number',
          value: Number(token.text),
          position: token.position,
        };
      case TokenType.LeftParen: {
        const inner = this.expression(0, depth + 1);
        this.expect(TokenType.RightParen);
        return inner;
      }
      case TokenType.Name:
        return this.name(token, depth);
      default:
        throw unexpected(token);
    }
  }

  private name(token: Token, depth: number): FormulaNode {
    const upper = token.text.toUpperCase();
    if (this.peek().type === TokenType.LeftParen) {
      if (!isFormulaFunction(upper)) {
        throw formulaError(
          FormulaIssue.UnknownFunction,
          token.position,
          token.text,
        );
      }
      this.next();
      return {
        kind: 'call',
        fn: upper,
        args: this.args(depth),
        position: token.position,
      };
    }
    const literal = LITERALS[upper];
    if (literal !== undefined)
      return { kind: 'boolean', value: literal, position: token.position };
    if (isFormulaField(token.text)) {
      return { kind: 'field', field: token.text, position: token.position };
    }
    throw formulaError(FormulaIssue.UnknownName, token.position, token.text);
  }

  private args(depth: number): FormulaNode[] {
    const args: FormulaNode[] = [];
    if (this.peek().type === TokenType.RightParen) {
      this.next();
      return args;
    }
    for (;;) {
      args.push(this.expression(0, depth + 1));
      const token = this.next();
      if (token.type === TokenType.RightParen) return args;
      if (token.type !== TokenType.Comma) throw unexpected(token);
    }
  }
}

function unexpected(token: Token) {
  return token.type === TokenType.End
    ? formulaError(FormulaIssue.UnexpectedEnd, token.position)
    : formulaError(FormulaIssue.UnexpectedToken, token.position, token.text);
}

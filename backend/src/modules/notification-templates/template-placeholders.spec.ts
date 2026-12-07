import { placeholderProblems } from './template-placeholders';

const ALLOWED = ['store', 'rows'];

describe('placeholderProblems', () => {
  it('accepts known variables, spaces inside braces and plain text', () => {
    expect(
      placeholderProblems('Вернули {{rows}} в «{{ store }}»', ALLOWED),
    ).toEqual([]);
    expect(placeholderProblems('Без подстановок', ALLOWED)).toEqual([]);
  });

  it('reports an unknown variable', () => {
    expect(placeholderProblems('Привет, {{name}}', ALLOWED)).toEqual([
      { kind: 'unknown', name: 'name' },
    ]);
  });

  it('reports unclosed or stray braces', () => {
    expect(placeholderProblems('Вернули {{rows в маркете', ALLOWED)).toEqual([
      { kind: 'malformed' },
    ]);
    expect(placeholderProblems('Итог }} {{rows}}', ALLOWED)).toEqual([
      { kind: 'malformed' },
    ]);
    expect(placeholderProblems('{{Store Name}}', ALLOWED)).toEqual([
      { kind: 'malformed' },
    ]);
  });
});

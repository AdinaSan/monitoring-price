import { ImportIssueCode } from '../issues/import-issue-code.enum';
import {
  parseNumberText,
  readDate,
  readNumber,
  readText,
} from './cell-parsers';

const PRICE = { sign: 'positive', integer: true, max: 2_147_483_647 } as const;
const VOLUME = { sign: 'non_negative', scale: 3, max: 1e11 } as const;

describe('Excel cell parsing', () => {
  it.each([
    ['1 234,5', 1234.5],
    ['1\u00a0234', 1234],
    ['4790', 4790],
    ['4790.50', 4790.5],
    ['1,234.50', 1234.5],
    ['1.234,50', 1234.5],
    ['1.234.567', 1234567],
    ['-3', -3],
  ])('reads number text %p as %p', (text, expected) => {
    expect(parseNumberText(text)).toBe(expected);
  });

  it.each(['abc', '1,2,3,4', '1.234,5.6', '', '12 сум'])(
    'rejects %p as a number',
    (text) => {
      expect(parseNumberText(text)).toBeNull();
    },
  );

  it('checks prices: whole sum, > 0; tolerates float noise from Excel', () => {
    expect(readNumber(4790.0000000001, PRICE)).toEqual({
      ok: true,
      value: 4790,
    });
    expect(readNumber('4 790', PRICE)).toEqual({ ok: true, value: 4790 });
    expect(readNumber(4790.5, PRICE)).toMatchObject({
      code: ImportIssueCode.InvalidInteger,
    });
    expect(readNumber(0, PRICE)).toMatchObject({
      code: ImportIssueCode.MustBePositive,
    });
    expect(readNumber(3e9, PRICE)).toMatchObject({
      code: ImportIssueCode.ValueTooLarge,
    });
    expect(readNumber('#N/A', PRICE)).toEqual({ ok: true, value: null });
    expect(readNumber('#DIV/0!', PRICE)).toMatchObject({
      code: ImportIssueCode.FormulaError,
    });
    expect(readNumber(true, PRICE)).toMatchObject({
      code: ImportIssueCode.InvalidNumber,
    });
  });

  it('keeps sales volume decimals (weight items) and allows 0', () => {
    expect(readNumber(4499.4820000001, VOLUME)).toEqual({
      ok: true,
      value: 4499.482,
    });
    expect(readNumber('0', VOLUME)).toEqual({ ok: true, value: 0 });
    expect(readNumber(-1, VOLUME)).toMatchObject({
      code: ImportIssueCode.MustBeNonNegative,
    });
  });

  it('reads dates: date cells, Excel serials, DD.MM.YYYY, ISO; 9999-12-31 means "no promo"', () => {
    expect(readDate(new Date(Date.UTC(2026, 10, 5)))).toEqual({
      ok: true,
      value: '2026-11-05',
    });
    expect(readDate(46_331)).toEqual({ ok: true, value: '2026-11-05' });
    expect(readDate('05.11.2026')).toEqual({ ok: true, value: '2026-11-05' });
    expect(readDate('5/11/2026')).toEqual({ ok: true, value: '2026-11-05' });
    expect(readDate('2026-11-05T00:00:00.000Z')).toEqual({
      ok: true,
      value: '2026-11-05',
    });
    expect(readDate('9999-12-31')).toEqual({ ok: true, value: null });
    expect(readDate(new Date(Date.UTC(9999, 11, 31)))).toEqual({
      ok: true,
      value: null,
    });
    expect(readDate('31.02.2026')).toMatchObject({
      code: ImportIssueCode.InvalidDate,
    });
    expect(readDate('завтра')).toMatchObject({
      code: ImportIssueCode.InvalidDate,
    });
    expect(readDate(null)).toEqual({ ok: true, value: null });
  });

  it('reads codes from numeric cells without exponent and trims text', () => {
    expect(readText(4006381333931)).toEqual({
      ok: true,
      value: '4006381333931',
    });
    expect(readText('  Каймак  Доброе ')).toEqual({
      ok: true,
      value: 'Каймак Доброе',
    });
    expect(readText('#Н/Д')).toEqual({ ok: true, value: null });
  });
});

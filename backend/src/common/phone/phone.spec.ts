import { normalizePhone, samePhone } from './phone';

describe('normalizePhone', () => {
  it.each([
    ['+998901234567', '+998901234567'],
    ['+998 (90) 123-45-67', '+998901234567'],
    ['  +998 90 123 45 67 ', '+998901234567'],
    ['998901234567', '+998901234567'],
    ['00998901234567', '+998901234567'],
    ['90 123 45 67', '+998901234567'],
    ['901234567', '+998901234567'],
    ['8 (90) 123-45-67', '+998901234567'],
    ['+7 916 123 45 67', '+79161234567'],
    ['+998 90 123 45 67', '+998901234567'],
  ])('normalizes %p to %p', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each([
    [''],
    ['+'],
    ['abc'],
    ['+998 90 12a 45 67'],
    ['+0998901234567'],
    ['12345'],
    ['+9989012345678901234'],
    ['++998901234567'],
  ])('rejects %p', (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});

describe('samePhone', () => {
  it('compares normalized numbers', () => {
    expect(samePhone('+998 90 123 45 67', '998901234567')).toBe(true);
    expect(samePhone('+998901234567', '+998931234567')).toBe(false);
  });

  it('never matches an invalid number', () => {
    expect(samePhone('abc', 'abc')).toBe(false);
  });
});

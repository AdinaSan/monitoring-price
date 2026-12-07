import { readCookie } from './cookies';

describe('readCookie', () => {
  it('finds a cookie among others', () => {
    expect(
      readCookie('a=1; pm_admin_session=abc; b=2', 'pm_admin_session'),
    ).toBe('abc');
  });

  it('returns undefined for a missing header, name or empty value', () => {
    expect(readCookie(undefined, 'x')).toBeUndefined();
    expect(readCookie('a=1', 'x')).toBeUndefined();
    expect(readCookie('x=', 'x')).toBeUndefined();
  });

  it('decodes percent-encoding and tolerates malformed values', () => {
    expect(readCookie('x=a%20b', 'x')).toBe('a b');
    expect(readCookie('x=%E0%A4%A', 'x')).toBe('%E0%A4%A');
  });

  it('does not match by prefix', () => {
    expect(readCookie('xx=1; x=2', 'x')).toBe('2');
  });
});

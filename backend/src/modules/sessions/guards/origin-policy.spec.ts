import { isOriginAllowed, originOf } from './origin-policy';

const ALLOWED = ['https://admin.korzinka.uz'];
const HOST = 'api.korzinka.uz';

describe('origin policy (CSRF)', () => {
  it.each([
    ['allowed frontend', 'https://admin.korzinka.uz', true],
    [
      'allowed frontend with trailing slash',
      'https://admin.korzinka.uz/',
      true,
    ],
    ['same host as API', 'https://api.korzinka.uz', true],
    ['foreign site', 'https://evil.example', false],
    ['lookalike subdomain', 'https://admin.korzinka.uz.evil.example', false],
    ['other scheme', 'http://admin.korzinka.uz', false],
    ['opaque origin', 'null', false],
    ['garbage', 'not a url', false],
  ])('%s → %s', (_name, origin, expected) => {
    expect(
      isOriginAllowed({ origin, allowedOrigins: ALLOWED, host: HOST }),
    ).toBe(expected);
  });

  it('lets non-browser clients without Origin and Referer through', () => {
    expect(
      isOriginAllowed({
        origin: undefined,
        allowedOrigins: ALLOWED,
        host: HOST,
      }),
    ).toBe(true);
  });

  it('extracts the origin from a Referer', () => {
    expect(originOf('https://admin.korzinka.uz/review?x=1')).toBe(
      'https://admin.korzinka.uz',
    );
    expect(originOf('::')).toBeUndefined();
    expect(originOf(undefined)).toBeUndefined();
  });
});

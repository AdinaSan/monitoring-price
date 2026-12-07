import {
  generateOpaqueToken,
  hashOpaqueToken,
  secretsEqual,
} from './opaque-token';

/** Алфавит, который бот принимает в `/start <token>` (bot/app/config/constants.py). */
const BOT_TOKEN_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

describe('opaque tokens', () => {
  it('generates URL-safe tokens the bot accepts in /start', () => {
    const tokens = Array.from({ length: 50 }, () => generateOpaqueToken());

    for (const token of tokens) {
      expect(token).toMatch(BOT_TOKEN_PATTERN);
      expect(token).toHaveLength(43);
    }
    expect(new Set(tokens).size).toBe(tokens.length);
  });

  it('keeps the prefix', () => {
    expect(generateOpaqueToken('pm_app_')).toMatch(/^pm_app_[\w-]{43}$/);
  });

  it('stores a stable SHA-256 hash, never the token itself', () => {
    const token = generateOpaqueToken();
    const hash = hashOpaqueToken(token);

    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashOpaqueToken(token)).toBe(hash);
    expect(hash).not.toContain(token);
    expect(hashOpaqueToken(`${token}x`)).not.toBe(hash);
  });

  it('compares secrets of any length in constant time', () => {
    expect(secretsEqual('secret-value', 'secret-value')).toBe(true);
    expect(secretsEqual('secret-value', 'secret-valuE')).toBe(false);
    expect(secretsEqual('short', 'a-much-longer-secret')).toBe(false);
    expect(secretsEqual('', 'secret')).toBe(false);
  });
});

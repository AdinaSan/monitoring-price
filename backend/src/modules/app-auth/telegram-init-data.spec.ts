import { signInitData } from '../../common/testing/telegram-init-data';
import {
  INIT_DATA_FUTURE_SKEW_SECONDS,
  InitDataRejection,
  verifyInitData,
} from './telegram-init-data';

const BOT_TOKEN = '987654321:FAKE-unit-test-bot-token-0000000000';
const OTHER_BOT_TOKEN = '987654321:ANOTHER-bot-token-000000000000000000';
const NOW = new Date('2026-12-06T10:00:00Z');
const DAY_SECONDS = 86_400;
const TELEGRAM_ID = 123_456_789;
const check = { botToken: BOT_TOKEN, now: NOW, maxAgeSeconds: DAY_SECONDS };

const secondsAgo = (seconds: number) =>
  new Date(NOW.getTime() - seconds * 1_000);

function signed(authDate = secondsAgo(60), token = BOT_TOKEN) {
  return signInitData({ telegramId: TELEGRAM_ID, authDate }, token);
}

/** Меняет значение поля, не трогая подпись. */
function tamper(raw: string, key: string, value: string): string {
  const params = new URLSearchParams(raw);
  params.set(key, value);
  return params.toString();
}

describe('verifyInitData', () => {
  it('accepts data signed with the bot token and returns the Telegram user', () => {
    const result = verifyInitData(signed(), check);

    expect(result).toMatchObject({
      ok: true,
      user: { id: TELEGRAM_ID, username: 'dilnoza_yu' },
      authDate: secondsAgo(60),
    });
  });

  it('accepts extra fields such as signature as part of the signed data', () => {
    const raw = signInitData(
      {
        telegramId: TELEGRAM_ID,
        authDate: secondsAgo(5),
        extra: { signature: 'ed25519-signature', chat_type: 'private' },
      },
      BOT_TOKEN,
    );

    expect(verifyInitData(raw, check).ok).toBe(true);
  });

  it.each([
    ['user', JSON.stringify({ id: 1, first_name: 'Mallory' })],
    ['auth_date', String(Math.floor(NOW.getTime() / 1_000))],
    ['query_id', 'another'],
  ])('rejects a tampered %s as a signature error', (key, value) => {
    expect(verifyInitData(tamper(signed(), key, value), check)).toEqual({
      ok: false,
      reason: InitDataRejection.Signature,
    });
  });

  it('rejects data signed by another bot', () => {
    expect(
      verifyInitData(signed(secondsAgo(60), OTHER_BOT_TOKEN), check),
    ).toEqual({ ok: false, reason: InitDataRejection.Signature });
  });

  it('rejects a forged hash of the right format', () => {
    const raw = tamper(signed(), 'hash', 'a'.repeat(64));
    expect(verifyInitData(raw, check)).toEqual({
      ok: false,
      reason: InitDataRejection.Signature,
    });
  });

  it('fails closed when the bot token is not configured', () => {
    expect(verifyInitData(signed(), { ...check, botToken: undefined })).toEqual(
      { ok: false, reason: InitDataRejection.Signature },
    );
  });

  it('rejects auth_date older than the parameter', () => {
    expect(verifyInitData(signed(secondsAgo(DAY_SECONDS + 1)), check)).toEqual({
      ok: false,
      reason: InitDataRejection.Expired,
    });
    expect(verifyInitData(signed(secondsAgo(DAY_SECONDS)), check).ok).toBe(
      true,
    );
  });

  it('tolerates small clock skew but not auth_date far in the future', () => {
    expect(verifyInitData(signed(secondsAgo(-30)), check).ok).toBe(true);
    expect(
      verifyInitData(
        signed(secondsAgo(-INIT_DATA_FUTURE_SKEW_SECONDS - 1)),
        check,
      ),
    ).toEqual({ ok: false, reason: InitDataRejection.Expired });
  });

  it('checks the signature before the age: a forged old string is a signature error', () => {
    const raw = tamper(
      signed(secondsAgo(DAY_SECONDS * 2)),
      'query_id',
      'forged',
    );
    expect(verifyInitData(raw, check)).toEqual({
      ok: false,
      reason: InitDataRejection.Signature,
    });
  });

  it.each([
    ['an empty string', ''],
    ['garbage', 'not init data at all'],
    ['no hash', 'auth_date=1&user=%7B%22id%22%3A1%7D'],
    ['a non-hex hash', signed().replace(/hash=[0-9a-f]+/, 'hash=zz')],
    ['a duplicated key', `${signed()}&auth_date=1`],
    ['a duplicated hash', `${signed()}&hash=${'b'.repeat(64)}`],
    ['no auth_date', removeKey(signed(), 'auth_date')],
    ['a non-numeric auth_date', tamper(signed(), 'auth_date', '12a')],
    ['no user', removeKey(signed(), 'user')],
    ['a user without id', tamper(signed(), 'user', '{"first_name":"A"}')],
    ['a user that is not JSON', tamper(signed(), 'user', '{id:1')],
    ['a negative user id', tamper(signed(), 'user', '{"id":-5}')],
  ])('rejects %s as malformed', (_name, raw) => {
    expect(verifyInitData(raw, check)).toEqual({
      ok: false,
      reason: InitDataRejection.Malformed,
    });
  });
});

function removeKey(raw: string, key: string): string {
  const params = new URLSearchParams(raw);
  params.delete(key);
  return params.toString();
}

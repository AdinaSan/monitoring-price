import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { MS_PER_SECOND } from '../../common/time/clock';

/*
 * Проверка Telegram Mini App initData (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app):
 * secret_key = HMAC_SHA256(key = "WebAppData", data = bot_token);
 * hash = hex(HMAC_SHA256(key = secret_key, data = data_check_string)),
 * data_check_string — все поля, кроме `hash`, «key=value», по алфавиту, через `\n`.
 * Чистые функции без Nest: тестируются с настоящей подписью.
 */

/** Почему initData отклонены (`details.reason` ошибки 401 `TELEGRAM_INIT_DATA_INVALID`). */
export enum InitDataRejection {
  /** Подпись не сошлась (подделка, чужой бот) или токен бота не настроен. */
  Signature = 'signature',
  /** `auth_date` старше параметра `app_init_data_max_age_seconds`. */
  Expired = 'expired',
  /** Строка не разбирается: нет `hash`/`auth_date`/`user`, повтор ключа, неверный формат. */
  Malformed = 'malformed',
}

/** Ключ HMAC для получения секрета из токена бота (константа алгоритма Telegram). */
export const WEB_APP_DATA_KEY = 'WebAppData';

const HASH_FIELD = 'hash';
const AUTH_DATE_FIELD = 'auth_date';
const USER_FIELD = 'user';
const HMAC_ALGORITHM = 'sha256';
const HASH_PATTERN = /^[0-9a-f]{64}$/;
const UNIX_SECONDS_PATTERN = /^\d{1,12}$/;
const LINE_SEPARATOR = '\n';

/** Допуск на расхождение часов Telegram и сервера: `auth_date` чуть из будущего — не подделка. */
export const INIT_DATA_FUTURE_SKEW_SECONDS = 60;

/** Поле `user` initData: нужен только id, остальное — для удобства. */
const TelegramUserSchema = z.object({
  id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  username: z.string().optional(),
  language_code: z.string().optional(),
});

export type TelegramInitDataUser = z.infer<typeof TelegramUserSchema>;

export interface InitDataCheck {
  botToken: string | undefined;
  now: Date;
  maxAgeSeconds: number;
}

export type InitDataResult =
  | { ok: true; user: TelegramInitDataUser; authDate: Date }
  | { ok: false; reason: InitDataRejection };

const reject = (reason: InitDataRejection): InitDataResult => ({
  ok: false,
  reason,
});

/** Пары ключ-значение без повторов; `null` — повтор ключа или пустой ключ. */
function parseUniquePairs(raw: string): Map<string, string> | null {
  const pairs = new Map<string, string>();
  for (const [key, value] of new URLSearchParams(raw)) {
    if (key === '' || pairs.has(key)) {
      return null;
    }
    pairs.set(key, value);
  }
  return pairs;
}

/** data_check_string: все поля, кроме `hash`, отсортированные по ключу. */
export function buildDataCheckString(pairs: ReadonlyMap<string, string>) {
  return [...pairs.entries()]
    .filter(([key]) => key !== HASH_FIELD)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join(LINE_SEPARATOR);
}

/** Подпись data_check_string токеном бота (hex) — так же считает Telegram. */
export function signDataCheckString(dataCheckString: string, botToken: string) {
  const secret = createHmac(HMAC_ALGORITHM, WEB_APP_DATA_KEY)
    .update(botToken)
    .digest();
  return createHmac(HMAC_ALGORITHM, secret)
    .update(dataCheckString)
    .digest('hex');
}

function parseUser(raw: string | undefined): TelegramInitDataUser | null {
  if (raw === undefined) {
    return null;
  }
  try {
    const parsed = TelegramUserSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Проверяет initData: формат → подпись → срок. Срок проверяется только после подписи,
 * чтобы подделка не узнала ничего, кроме «подпись неверна».
 */
export function verifyInitData(
  raw: string,
  check: InitDataCheck,
): InitDataResult {
  const pairs = parseUniquePairs(raw);
  const hash = pairs?.get(HASH_FIELD);
  const authDateRaw = pairs?.get(AUTH_DATE_FIELD);
  const user = parseUser(pairs?.get(USER_FIELD));
  if (
    !pairs ||
    hash === undefined ||
    !HASH_PATTERN.test(hash) ||
    authDateRaw === undefined ||
    !UNIX_SECONDS_PATTERN.test(authDateRaw) ||
    !user
  ) {
    return reject(InitDataRejection.Malformed);
  }
  if (check.botToken === undefined) {
    return reject(InitDataRejection.Signature);
  }
  const expected = Buffer.from(
    signDataCheckString(buildDataCheckString(pairs), check.botToken),
    'hex',
  );
  if (!timingSafeEqual(expected, Buffer.from(hash, 'hex'))) {
    return reject(InitDataRejection.Signature);
  }
  const authDateSeconds = Number(authDateRaw);
  const ageSeconds = check.now.getTime() / MS_PER_SECOND - authDateSeconds;
  if (
    ageSeconds > check.maxAgeSeconds ||
    ageSeconds < -INIT_DATA_FUTURE_SKEW_SECONDS
  ) {
    return reject(InitDataRejection.Expired);
  }
  return {
    ok: true,
    user,
    authDate: new Date(authDateSeconds * MS_PER_SECOND),
  };
}

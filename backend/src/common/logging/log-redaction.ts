import { INTERNAL_BOT_ROUTE_PREFIX } from '../constants/api.constants';
import { HttpHeader } from '../constants/http-headers.constants';
import { isRecord } from '../utils/is-record';

/** Чем заменяются чувствительные значения в логах. */
export const LOG_REDACTED_VALUE = '[REDACTED]';

/** Заголовки запроса/ответа с секретами. */
const SENSITIVE_HEADERS = [
  HttpHeader.Authorization,
  HttpHeader.Cookie,
  HttpHeader.InternalToken,
].map((header) => header.toLowerCase());

/** Поля с персональными данными и секретами (на любом уровне вложенности до MAX_DEPTH). */
const SENSITIVE_FIELDS = [
  'password',
  'password_hash',
  'initData',
  'init_data',
  'phone',
  'token',
  'access_token',
  'refresh_token',
] as const;

/** Глубина поиска полей: `field`, `*.field`, `*.*.field`, … */
const MAX_DEPTH = 4;
const WILDCARD = '*';

function fieldPaths(field: string): string[] {
  return Array.from({ length: MAX_DEPTH }, (_, depth) =>
    [...Array<string>(depth).fill(WILDCARD), field].join('.'),
  );
}

/** Пути для `pino.redact`. */
export const LOG_REDACT_PATHS: readonly string[] = [
  ...SENSITIVE_HEADERS.map((header) => `req.headers["${header}"]`),
  `res.headers["${HttpHeader.SetCookie.toLowerCase()}"]`,
  ...SENSITIVE_FIELDS.flatMap(fieldPaths),
];

/**
 * Секреты в пути URL: токен ссылки-приглашения в `GET /internal/bot/invitations/{token}`
 * (контракт бота) — открытый одноразовый токен не должен оседать в access-логе.
 */
const URL_SECRET_PATTERNS: readonly RegExp[] = [
  new RegExp(`(/${INTERNAL_BOT_ROUTE_PREFIX}/invitations/)[^/?#]+`, 'g'),
];

export function redactUrlSecrets(url: string): string {
  return URL_SECRET_PATTERNS.reduce(
    (current, pattern) => current.replace(pattern, `$1${LOG_REDACTED_VALUE}`),
    url,
  );
}

/** Сериализатор `req` для pino-http (поверх стандартного): прячет секреты в `url`. */
export function redactRequestUrl(request: unknown): unknown {
  if (!isRecord(request) || typeof request.url !== 'string') {
    return request;
  }
  return { ...request, url: redactUrlSecrets(request.url) };
}

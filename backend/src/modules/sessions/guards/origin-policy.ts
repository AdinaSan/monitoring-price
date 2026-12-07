/** Методы без побочных эффектов: CSRF-проверка Origin к ним не применяется. */
export const SAFE_HTTP_METHODS: ReadonlySet<string> = new Set([
  'GET',
  'HEAD',
  'OPTIONS',
]);

/** Значение Origin у «непрозрачных» источников (sandbox-iframe, file://) — не доверяем. */
const OPAQUE_ORIGIN = 'null';

export interface OriginPolicyInput {
  /** Заголовок Origin или источник из Referer; `undefined` — браузер не прислал ни того, ни другого. */
  origin: string | undefined;
  /** Разрешённые адреса фронтендов (CORS_ORIGINS). */
  allowedOrigins: readonly string[];
  /** Заголовок Host запроса: запрос с того же адреса, что и API, разрешён. */
  host: string | undefined;
}

/** Источник (`scheme://host[:port]`) из URL; `undefined` — не URL. */
export function originOf(url: string | undefined): string | undefined {
  if (url === undefined) {
    return undefined;
  }
  try {
    return new URL(url).origin;
  } catch {
    return undefined;
  }
}

/**
 * CSRF-политика cookie-сессии для изменяющих запросов:
 * - источник из CORS_ORIGINS или тот же хост, что у API, — разрешён;
 * - чужой или непрозрачный (`null`) — запрещён;
 * - нет ни Origin, ни Referer — разрешён: так ходят не браузеры (curl, тесты, бот),
 *   а браузеры на кросс-доменный POST Origin присылают всегда; плюс cookie SameSite=Lax.
 */
export function isOriginAllowed(input: OriginPolicyInput): boolean {
  const { origin } = input;
  if (origin === undefined) {
    return true;
  }
  if (origin === OPAQUE_ORIGIN) {
    return false;
  }
  const normalized = originOf(origin);
  if (normalized === undefined) {
    return false;
  }
  if (
    input.allowedOrigins.some((allowed) => originOf(allowed) === normalized)
  ) {
    return true;
  }
  return input.host !== undefined && new URL(normalized).host === input.host;
}

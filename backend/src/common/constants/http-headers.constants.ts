/** Имена HTTP-заголовков, которые использует API. */
export const HttpHeader = {
  /** Сквозной идентификатор запроса: принимается от клиента или генерируется сервером. */
  RequestId: 'X-Request-Id',
  /** Ключ идемпотентности для небезопасных операций (офлайн-очередь Mini App). */
  IdempotencyKey: 'Idempotency-Key',
  /** Сервисный токен для внутренних вызовов (Telegram-бот → backend). */
  InternalToken: 'X-Internal-Token',
  Authorization: 'Authorization',
  Cookie: 'Cookie',
  SetCookie: 'Set-Cookie',
  /** Через сколько секунд можно повторить запрос (429 `AUTH_LOCKED`). */
  RetryAfter: 'Retry-After',
  /** Источник запроса браузера — по нему проверяется CSRF для cookie-сессии. */
  Origin: 'Origin',
  /** Резервный источник, если браузер не прислал Origin. */
  Referer: 'Referer',
  /** Имя файла выгрузки/шаблона; нужен браузеру на другом домене (CORS `exposedHeaders`). */
  ContentDisposition: 'Content-Disposition',
  Host: 'Host',
  UserAgent: 'User-Agent',
} as const;

/** Ограничения на входящий X-Request-Id: если не подходит — генерируем свой. */
export const REQUEST_ID_MAX_LENGTH = 128;
export const REQUEST_ID_PATTERN = /^[\w.:-]+$/;

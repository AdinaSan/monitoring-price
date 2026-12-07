/** Имя cookie с сессией админки (выдаётся после входа по логину и паролю). */
export const ADMIN_SESSION_COOKIE = 'pm_admin_session';

/** Путь cookie сессии: отправляется на все адреса сервера. */
export const ADMIN_SESSION_COOKIE_PATH = '/';

/** Имена схем авторизации в OpenAPI (components.securitySchemes). */
export enum SecurityScheme {
  /** Cookie-сессия админки. */
  AdminSession = 'adminSession',
  /** Bearer-сессия Mini App, выдаётся после проверки Telegram initData. */
  MiniAppSession = 'miniAppSession',
  /** Сервисный токен Telegram-бота для внутреннего API. */
  ServiceToken = 'serviceToken',
}

/** Длина случайного токена сессии, байт (256 бит энтропии); в БД — только SHA-256 от него. */
export const SESSION_TOKEN_BYTES = 32;

/**
 * Как часто продлевать сессию при активности, мс. Чаще не пишем в БД:
 * запрос раньше этого интервала после прошлого продления сессию не трогает.
 */
export const SESSION_TOUCH_INTERVAL_MS = 60_000;

/** Ограничения тела входа (контракт admin-auth.md). */
export const LOGIN_LIMITS = {
  LOGIN_MIN_LENGTH: 3,
  LOGIN_MAX_LENGTH: 64,
  PASSWORD_MIN_LENGTH: 1,
  PASSWORD_MAX_LENGTH: 128,
} as const;

/** Пароль, которым проверяется «пустой» хеш для неизвестного логина (время ответа не выдаёт логин). */
export const DUMMY_PASSWORD_BYTES = 32;

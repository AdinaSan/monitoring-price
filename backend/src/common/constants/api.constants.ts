/** Глобальный префикс REST API: все маршруты Nest начинаются с `/api`. */
export const API_GLOBAL_PREFIX = 'api';

/** Версия API по умолчанию (URI-версионирование): `/api/v1/...`. */
export const API_DEFAULT_VERSION = '1';

/** Префикс маршрутов админки: `/api/v1/admin/...` (cookie-сессия). */
export const ADMIN_ROUTE_PREFIX = 'admin';

/** Префикс маршрутов Mini App оператора: `/api/v1/app/...` (Bearer-сессия). */
export const APP_ROUTE_PREFIX = 'app';

/** Префикс внутреннего API для Telegram-бота: `/api/v1/internal/bot/...` (сервисный токен). */
export const INTERNAL_BOT_ROUTE_PREFIX = 'internal/bot';

/** Начало пути всех маршрутов Mini App — проверка «ответ ушёл оператору» не зависит от метаданных. */
export const APP_PATH_PREFIX = `/${API_GLOBAL_PREFIX}/v${API_DEFAULT_VERSION}/${APP_ROUTE_PREFIX}/`;

/** Маршрут служебных health-проверок: `/api/v1/health`. */
export const HEALTH_ROUTE = 'health';

/** Префикс URL health-проверок: такие запросы не пишутся в access-лог. */
export const HEALTH_PATH_PREFIX = `/${API_GLOBAL_PREFIX}/v${API_DEFAULT_VERSION}/${HEALTH_ROUTE}`;

/** Адрес интерактивной документации (Scalar UI). */
export const API_DOCS_PATH = `/${API_GLOBAL_PREFIX}/docs`;

/** Адрес OpenAPI-документа в формате JSON. */
export const API_DOCS_JSON_PATH = `${API_DOCS_PATH}/openapi.json`;

/** Файл, который пишет `bun run openapi:export` (относительно папки backend). */
export const OPENAPI_EXPORT_FILE = 'openapi.json';

/** Версия OpenAPI-документа (меняется при несовместимых изменениях контракта). */
export const OPENAPI_DOCUMENT_VERSION = '1.0.0';

/** Путь к файлу переменных окружения относительно рабочей папки backend. */
export const ENV_FILE_PATH = '.env';

/** Окружения запуска приложения. */
export enum NodeEnv {
  Development = 'development',
  Test = 'test',
  Production = 'production',
}

/** Уровни логирования pino. */
export enum LogLevel {
  Fatal = 'fatal',
  Error = 'error',
  Warn = 'warn',
  Info = 'info',
  Debug = 'debug',
  Trace = 'trace',
  Silent = 'silent',
}

/**
 * Значения по умолчанию для локальной разработки (docker-compose: PostgreSQL, Redis, Mailpit).
 * В production эти значения не подставляются — переменные обязательны (см. PRODUCTION_REQUIRED_ENV).
 */
export const DEV_ENV_DEFAULTS = {
  DATABASE_URL: 'postgres://pm:pm@localhost:5432/price_monitoring',
  REDIS_URL: 'redis://localhost:6379',
  SMTP_HOST: 'localhost',
  SMTP_PORT: 1025,
  SMTP_FROM: 'Korzinka Price Monitoring <no-reply@localhost>',
  ADMIN_APP_URL: 'http://localhost:5173',
  API_PUBLIC_URL: 'http://localhost:3000',
} as const;

/** Значения по умолчанию, одинаковые для всех окружений. */
export const ENV_DEFAULTS = {
  NODE_ENV: NodeEnv.Development,
  HOST: '0.0.0.0',
  PORT: 3000,
  APP_TZ: 'Asia/Tashkent',
  LOG_LEVEL: LogLevel.Info,
  API_DOCS_ENABLED: true,
  SMTP_SECURE: false,
  DATABASE_POOL_MAX: 10,
  DATABASE_CONNECTION_TIMEOUT_MS: 5_000,
  DATABASE_IDLE_TIMEOUT_MS: 30_000,
  HEALTH_CHECK_TIMEOUT_MS: 3_000,
  HEALTH_DISK_PATH: '/',
  HEALTH_DISK_THRESHOLD_PERCENT: 0.9,
  // waves: фоновые задачи BullMQ (BE-2.12)
  QUEUE_ENABLED: true,
  QUEUE_PREFIX: 'pm',
  SCHEDULER_TICK_EVERY_MS: 300_000,
  QUEUE_JOB_ATTEMPTS: 5,
  QUEUE_JOB_BACKOFF_MS: 30_000,
  QUEUE_KEEP_COMPLETED: 100,
  QUEUE_KEEP_FAILED: 1_000,
  QUEUE_REDIS_RETRY_MS: 60_000,
  // locks: блокировки, SSE, outbox бота (BE-3.03, BE-3.10, BE-3.11)
  LOCKS_TICK_EVERY_MS: 60_000,
  SSE_PING_INTERVAL_MS: 25_000,
  REALTIME_PUBSUB_ENABLED: true,
  REALTIME_PUBSUB_CHANNEL: 'pm:realtime',
  BOT_OUTBOX_STREAM: 'pm:bot:outbox',
  BOT_OUTBOX_GROUP: 'bot',
  BOT_OUTBOX_DEAD_STREAM: 'pm:bot:outbox:dead',
  BOT_OUTBOX_MAX_ATTEMPTS: 5,
  // bot status: порог «онлайн» по heartbeat (BOT-4.06)
  BOT_ONLINE_THRESHOLD_SECONDS: 180,
  // photos: хранилище и подписанные ссылки (BE-4.04, BE-4.05)
  STORAGE_DIR: 'storage',
  PHOTO_MAX_UPLOAD_BYTES: 10_485_760,
  PHOTO_LINK_TTL_SECONDS: 900,
  // office mail: повторы отправки писем (BE-4.11)
  EMAIL_MAX_ATTEMPTS: 6,
  EMAIL_RETRY_BASE_MS: 60_000,
  // security (BE-6.02): лимиты частоты, прокси, размер тела, предельный срок сессии
  RATE_LIMIT_ENABLED: true,
  RATE_LIMIT_WINDOW_MS: 60_000,
  RATE_LIMIT_MAX: 300,
  RATE_LIMIT_AUTH_MAX: 20,
  RATE_LIMIT_INTERNAL_MAX: 1_200,
  TRUST_PROXY_HOPS: 0,
  HTTP_JSON_BODY_LIMIT_BYTES: 1_048_576,
  ADMIN_SESSION_MAX_DAYS: 90,
} as const;

/** Переменные, которые в production обязаны быть заданы явно. */
export const PRODUCTION_REQUIRED_ENV = [
  'DATABASE_URL',
  'REDIS_URL',
  'CORS_ORIGINS',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASSWORD',
  'SMTP_FROM',
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_BOT_USERNAME',
  'INTERNAL_API_TOKEN',
  'FILE_URL_SECRET',
  'ADMIN_APP_URL',
  'API_PUBLIC_URL',
] as const;

/** Ограничения значений переменных окружения. */
export const ENV_LIMITS = {
  PORT_MIN: 1,
  PORT_MAX: 65_535,
  INTERNAL_API_TOKEN_MIN_LENGTH: 32,
  FILE_URL_SECRET_MIN_LENGTH: 32,
  DATABASE_POOL_MAX_LIMIT: 100,
  /**
   * Минимальная длина пароля суперадмина из сида.
   * TODO(Q-31): политика паролей офиса не описана в ТЗ; 12 символов — временное значение.
   */
  SEED_SUPERADMIN_PASSWORD_MIN_LENGTH: 12,
} as const;

/** Переменные сида суперадмина: задаются обе или ни одной. */
export const SEED_SUPERADMIN_ENV = [
  'SEED_SUPERADMIN_EMAIL',
  'SEED_SUPERADMIN_PASSWORD',
] as const;

/** Формат токена Telegram-бота: `<bot_id>:<secret>`. */
export const TELEGRAM_BOT_TOKEN_PATTERN = /^\d+:[\w-]{30,}$/;

/** Имя Telegram-бота: 5–32 символа, латиница, цифры и `_`, оканчивается на `bot` (правила BotFather). */
export const TELEGRAM_BOT_USERNAME_PATTERN = /^[a-z][a-z0-9_]{1,28}bot$/i;

/** Разделитель списков в env (например, CORS_ORIGINS). */
export const ENV_LIST_SEPARATOR = ',';

/** Допустимые схемы URL подключения (без двоеточия, как в `URL.protocol`). */
export const POSTGRES_URL_PROTOCOL = /^postgres(ql)?$/;
export const REDIS_URL_PROTOCOL = /^rediss?$/;
export const HTTP_URL_PROTOCOL = /^https?$/;

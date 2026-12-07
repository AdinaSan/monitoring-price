import { z } from 'zod';
import {
  DEV_ENV_DEFAULTS,
  ENV_DEFAULTS,
  ENV_LIMITS,
  ENV_LIST_SEPARATOR,
  HTTP_URL_PROTOCOL,
  LogLevel,
  NodeEnv,
  POSTGRES_URL_PROTOCOL,
  PRODUCTION_REQUIRED_ENV,
  REDIS_URL_PROTOCOL,
  SEED_SUPERADMIN_ENV,
  TELEGRAM_BOT_TOKEN_PATTERN,
  TELEGRAM_BOT_USERNAME_PATTERN,
} from './env.constants';

const portSchema = z.coerce
  .number()
  .int()
  .min(ENV_LIMITS.PORT_MIN)
  .max(ENV_LIMITS.PORT_MAX);

const positiveIntSchema = z.coerce.number().int().positive();

const timeZoneSchema = z.string().refine(isValidTimeZone, {
  error: 'Unknown IANA time zone (example: Asia/Tashkent)',
});

/** Список origin через запятую: `https://admin.example.uz,https://app.example.uz`. */
const corsOriginsSchema = z
  .string()
  .transform((value) =>
    value
      .split(ENV_LIST_SEPARATOR)
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
  )
  .pipe(z.array(z.url({ protocol: HTTP_URL_PROTOCOL })));

/**
 * Схема «как пришло из окружения»: инфраструктурные переменные необязательны,
 * чтобы в dev работали значения по умолчанию. Обязательность в production
 * проверяется отдельно (см. envSchema).
 */
const rawEnvSchema = z.object({
  NODE_ENV: z.enum(NodeEnv).default(ENV_DEFAULTS.NODE_ENV),
  HOST: z.string().min(1).default(ENV_DEFAULTS.HOST),
  PORT: portSchema.default(ENV_DEFAULTS.PORT),
  APP_TZ: timeZoneSchema.default(ENV_DEFAULTS.APP_TZ),
  LOG_LEVEL: z.enum(LogLevel).default(ENV_DEFAULTS.LOG_LEVEL),
  API_DOCS_ENABLED: z.stringbool().default(ENV_DEFAULTS.API_DOCS_ENABLED),
  CORS_ORIGINS: corsOriginsSchema.optional(),

  DATABASE_URL: z.url({ protocol: POSTGRES_URL_PROTOCOL }).optional(),
  DATABASE_POOL_MAX: positiveIntSchema
    .max(ENV_LIMITS.DATABASE_POOL_MAX_LIMIT)
    .default(ENV_DEFAULTS.DATABASE_POOL_MAX),
  DATABASE_CONNECTION_TIMEOUT_MS: positiveIntSchema.default(
    ENV_DEFAULTS.DATABASE_CONNECTION_TIMEOUT_MS,
  ),
  DATABASE_IDLE_TIMEOUT_MS: positiveIntSchema.default(
    ENV_DEFAULTS.DATABASE_IDLE_TIMEOUT_MS,
  ),

  REDIS_URL: z.url({ protocol: REDIS_URL_PROTOCOL }).optional(),

  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: portSchema.optional(),
  SMTP_SECURE: z.stringbool().default(ENV_DEFAULTS.SMTP_SECURE),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASSWORD: z.string().min(1).optional(),
  SMTP_FROM: z.string().min(1).optional(),
  /** Попыток отправить письмо до отказа; задержка между попытками растёт вдвое. */
  EMAIL_MAX_ATTEMPTS: positiveIntSchema.default(
    ENV_DEFAULTS.EMAIL_MAX_ATTEMPTS,
  ),
  /** Задержка перед первой повторной отправкой письма, мс. */
  EMAIL_RETRY_BASE_MS: positiveIntSchema.default(
    ENV_DEFAULTS.EMAIL_RETRY_BASE_MS,
  ),
  /** Адрес админки для ссылок в письмах (`https://admin.korzinka.uz`); в production обязателен. */
  ADMIN_APP_URL: z.url().optional(),
  /** Внешний адрес API для ссылок в xlsx-выгрузках (временные ссылки на фото); в production обязателен. */
  API_PUBLIC_URL: z.url().optional(),

  TELEGRAM_BOT_TOKEN: z
    .string()
    .regex(TELEGRAM_BOT_TOKEN_PATTERN, {
      error: 'Expected Telegram bot token in format <bot_id>:<secret>',
    })
    .optional(),
  /** Имя бота без `@` — для ссылок-приглашений `https://t.me/<имя>?start=<токен>`. */
  TELEGRAM_BOT_USERNAME: z
    .string()
    .regex(TELEGRAM_BOT_USERNAME_PATTERN, {
      error: 'Expected Telegram bot username without @, ending with "bot"',
    })
    .optional(),
  INTERNAL_API_TOKEN: z
    .string()
    .min(ENV_LIMITS.INTERNAL_API_TOKEN_MIN_LENGTH)
    .optional(),

  HEALTH_CHECK_TIMEOUT_MS: positiveIntSchema.default(
    ENV_DEFAULTS.HEALTH_CHECK_TIMEOUT_MS,
  ),
  HEALTH_DISK_PATH: z.string().min(1).default(ENV_DEFAULTS.HEALTH_DISK_PATH),
  HEALTH_DISK_THRESHOLD_PERCENT: z.coerce
    .number()
    .gt(0)
    .max(1)
    .default(ENV_DEFAULTS.HEALTH_DISK_THRESHOLD_PERCENT),

  // monitoring (CMN-6.04)
  /** DSN Sentry (или совместимого self-hosted); не задан — ошибки только в логе. */
  SENTRY_DSN: z.url().optional(),
  /** Окружение в Sentry (`staging`, `production`); не задано — NODE_ENV. */
  SENTRY_ENVIRONMENT: z.string().min(1).optional(),
  /** Версия для группировки ошибок (тег образа или git sha). */
  SENTRY_RELEASE: z.string().min(1).optional(),

  // security (BE-6.02)
  /** false — без лимитов частоты (только для отладки и нагрузочных тестов). */
  RATE_LIMIT_ENABLED: z.stringbool().default(ENV_DEFAULTS.RATE_LIMIT_ENABLED),
  /** Окно подсчёта запросов, мс. */
  RATE_LIMIT_WINDOW_MS: positiveIntSchema.default(
    ENV_DEFAULTS.RATE_LIMIT_WINDOW_MS,
  ),
  /** Запросов за окно с одного IP — обычные эндпоинты. */
  RATE_LIMIT_MAX: positiveIntSchema.default(ENV_DEFAULTS.RATE_LIMIT_MAX),
  /** Запросов за окно с одного IP — вход в админку и в Mini App. */
  RATE_LIMIT_AUTH_MAX: positiveIntSchema.default(
    ENV_DEFAULTS.RATE_LIMIT_AUTH_MAX,
  ),
  /** Запросов за окно — внутренний API бота (`/internal/bot/*`). */
  RATE_LIMIT_INTERNAL_MAX: positiveIntSchema.default(
    ENV_DEFAULTS.RATE_LIMIT_INTERNAL_MAX,
  ),
  /** Сколько прокси перед API (Caddy — 1): иначе `req.ip` — адрес прокси. 0 — напрямую. */
  TRUST_PROXY_HOPS: z.coerce
    .number()
    .int()
    .min(0)
    .default(ENV_DEFAULTS.TRUST_PROXY_HOPS),
  /** Предельный размер JSON-тела запроса, байт (файлы идут multipart со своими лимитами). */
  HTTP_JSON_BODY_LIMIT_BYTES: positiveIntSchema.default(
    ENV_DEFAULTS.HTTP_JSON_BODY_LIMIT_BYTES,
  ),
  /** Абсолютный срок сессии админки от входа, дней: продление при активности не выходит за него. */
  ADMIN_SESSION_MAX_DAYS: positiveIntSchema.default(
    ENV_DEFAULTS.ADMIN_SESSION_MAX_DAYS,
  ),

  // waves: очередь фоновых задач BullMQ (BE-2.12)
  /** false — планировщик не запускается (тесты, openapi:export, отладка без Redis). */
  QUEUE_ENABLED: z.stringbool().default(ENV_DEFAULTS.QUEUE_ENABLED),
  /** Префикс ключей BullMQ в Redis. */
  QUEUE_PREFIX: z.string().min(1).default(ENV_DEFAULTS.QUEUE_PREFIX),
  /** Как часто планировщик проверяет расписания и сроки волн, мс. */
  SCHEDULER_TICK_EVERY_MS: positiveIntSchema.default(
    ENV_DEFAULTS.SCHEDULER_TICK_EVERY_MS,
  ),
  /** Попыток на задачу до статуса failed. */
  QUEUE_JOB_ATTEMPTS: positiveIntSchema.default(
    ENV_DEFAULTS.QUEUE_JOB_ATTEMPTS,
  ),
  /** Первая задержка повтора (экспоненциальная), мс. */
  QUEUE_JOB_BACKOFF_MS: positiveIntSchema.default(
    ENV_DEFAULTS.QUEUE_JOB_BACKOFF_MS,
  ),
  /** Сколько выполненных и упавших задач хранить в Redis. */
  QUEUE_KEEP_COMPLETED: positiveIntSchema.default(
    ENV_DEFAULTS.QUEUE_KEEP_COMPLETED,
  ),
  QUEUE_KEEP_FAILED: positiveIntSchema.default(ENV_DEFAULTS.QUEUE_KEEP_FAILED),
  /** Как часто повторять проверку Redis, если на старте он недоступен, мс. */
  QUEUE_REDIS_RETRY_MS: positiveIntSchema.default(
    ENV_DEFAULTS.QUEUE_REDIS_RETRY_MS,
  ),

  // locks: блокировки маркетов, SSE, outbox уведомлений бота (BE-3.03, BE-3.10, BE-3.11)
  /** Как часто снимать истёкшие блокировки, слать напоминания и выгружать outbox бота, мс. */
  LOCKS_TICK_EVERY_MS: positiveIntSchema.default(
    ENV_DEFAULTS.LOCKS_TICK_EVERY_MS,
  ),
  /** Пульс SSE (комментарий `: ping`), мс — чтобы прокси не рвали соединение. */
  SSE_PING_INTERVAL_MS: positiveIntSchema.default(
    ENV_DEFAULTS.SSE_PING_INTERVAL_MS,
  ),
  /** false — SSE только в пределах процесса (один инстанс, тесты); true — Redis pub/sub между инстансами. */
  REALTIME_PUBSUB_ENABLED: z
    .stringbool()
    .default(ENV_DEFAULTS.REALTIME_PUBSUB_ENABLED),
  /** Канал Redis pub/sub для событий SSE между инстансами. */
  REALTIME_PUBSUB_CHANNEL: z
    .string()
    .min(1)
    .default(ENV_DEFAULTS.REALTIME_PUBSUB_CHANNEL),
  /** Поток Redis Streams с уведомлениями для бота. */
  BOT_OUTBOX_STREAM: z.string().min(1).default(ENV_DEFAULTS.BOT_OUTBOX_STREAM),
  /** Группа потребителей бота в потоке outbox. */
  BOT_OUTBOX_GROUP: z.string().min(1).default(ENV_DEFAULTS.BOT_OUTBOX_GROUP),
  /** Поток «мёртвых» записей (не доставлены за BOT_OUTBOX_MAX_ATTEMPTS попыток). */
  BOT_OUTBOX_DEAD_STREAM: z
    .string()
    .min(1)
    .default(ENV_DEFAULTS.BOT_OUTBOX_DEAD_STREAM),
  /** Попыток доставки записи outbox (бэкенд → Redis и бот → Telegram) до dead-letter. */
  BOT_OUTBOX_MAX_ATTEMPTS: positiveIntSchema.default(
    ENV_DEFAULTS.BOT_OUTBOX_MAX_ATTEMPTS,
  ),

  // bot status (BOT-4.06)
  /** Сколько секунд без heartbeat бот ещё считается онлайн (3 пропущенных пульса по 60 с). */
  BOT_ONLINE_THRESHOLD_SECONDS: positiveIntSchema.default(
    ENV_DEFAULTS.BOT_ONLINE_THRESHOLD_SECONDS,
  ),

  // photos: хранилище файлов и подписанные ссылки (BE-4.04, BE-4.05)
  /** Каталог локального хранилища фото (абстракция storage; позже — S3). */
  STORAGE_DIR: z.string().min(1).default(ENV_DEFAULTS.STORAGE_DIR),
  /** Предел размера загружаемого фото, байт (на телефоне фото сжимается до ~1600 px). */
  PHOTO_MAX_UPLOAD_BYTES: positiveIntSchema.default(
    ENV_DEFAULTS.PHOTO_MAX_UPLOAD_BYTES,
  ),
  /** Сколько живёт подписанная ссылка на фото, с. */
  PHOTO_LINK_TTL_SECONDS: positiveIntSchema.default(
    ENV_DEFAULTS.PHOTO_LINK_TTL_SECONDS,
  ),
  /** Секрет HMAC подписанных ссылок на файлы; в production обязателен. */
  FILE_URL_SECRET: z
    .string()
    .min(ENV_LIMITS.FILE_URL_SECRET_MIN_LENGTH)
    .optional(),

  /** Суперадмин для `bun run db:seed`: создаётся, если такого логина ещё нет. */
  SEED_SUPERADMIN_EMAIL: z.email().optional(),
  SEED_SUPERADMIN_PASSWORD: z
    .string()
    .min(ENV_LIMITS.SEED_SUPERADMIN_PASSWORD_MIN_LENGTH)
    .optional(),
});

/**
 * Итоговая схема env: в production все переменные из PRODUCTION_REQUIRED_ENV обязательны,
 * в остальных окружениях подставляются значения для локальной инфраструктуры.
 */
export const envSchema = rawEnvSchema
  .superRefine(
    (env, ctx) => {
      const seedVarsSet = SEED_SUPERADMIN_ENV.filter(
        (key) => env[key] !== undefined,
      );
      if (seedVarsSet.length > 0) {
        for (const key of SEED_SUPERADMIN_ENV) {
          if (env[key] === undefined) {
            ctx.addIssue({
              code: 'custom',
              path: [key],
              message: `Required together with ${SEED_SUPERADMIN_ENV.join(', ')}`,
            });
          }
        }
      }
      if (env.NODE_ENV !== NodeEnv.Production) {
        return;
      }
      for (const key of PRODUCTION_REQUIRED_ENV) {
        if (env[key] === undefined) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: 'Required when NODE_ENV=production',
          });
        }
      }
    },
    // Проверяем и при других ошибках, чтобы показать все проблемы сразу.
    { when: () => true },
  )
  .transform((env) => ({
    ...env,
    CORS_ORIGINS: env.CORS_ORIGINS ?? [],
    DATABASE_URL: env.DATABASE_URL ?? DEV_ENV_DEFAULTS.DATABASE_URL,
    REDIS_URL: env.REDIS_URL ?? DEV_ENV_DEFAULTS.REDIS_URL,
    SMTP_HOST: env.SMTP_HOST ?? DEV_ENV_DEFAULTS.SMTP_HOST,
    SMTP_PORT: env.SMTP_PORT ?? DEV_ENV_DEFAULTS.SMTP_PORT,
    SMTP_FROM: env.SMTP_FROM ?? DEV_ENV_DEFAULTS.SMTP_FROM,
    ADMIN_APP_URL: env.ADMIN_APP_URL ?? DEV_ENV_DEFAULTS.ADMIN_APP_URL,
    API_PUBLIC_URL: env.API_PUBLIC_URL ?? DEV_ENV_DEFAULTS.API_PUBLIC_URL,
  }));

/** Провалидированная конфигурация приложения. */
export type Env = z.output<typeof envSchema>;

function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

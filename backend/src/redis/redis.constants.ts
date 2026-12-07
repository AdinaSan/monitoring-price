/** DI-токен общего клиента ioredis (кэш, health, SSE pub/sub; BullMQ создаёт свои соединения). */
export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

/** Имя соединения в `CLIENT LIST`. */
export const REDIS_CONNECTION_NAME = 'price-monitoring-api';

/** Сколько раз переотправлять команду при переподключении, прежде чем вернуть ошибку. */
export const REDIS_MAX_RETRIES_PER_REQUEST = 3;

/** Шаг и потолок задержки между попытками переподключения, мс. */
export const REDIS_RETRY_STEP_MS = 200;
export const REDIS_RETRY_MAX_DELAY_MS = 5_000;

/** Подмаршрут проверки готовности: `/api/v1/health/ready`. */
export const READY_ROUTE = 'ready';

/** Ключи проверок в ответе health (`info`, `error`, `details`). */
export enum HealthIndicatorKey {
  Database = 'database',
  Redis = 'redis',
  Disk = 'disk',
}

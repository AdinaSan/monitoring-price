import { HealthCheckStatus, HealthIndicatorStatus } from '@nestjs/terminus';
import type { HealthCheckResponse } from './health-response.dto';

/** Примеры ответов health для Swagger. */

export const LIVENESS_OK_EXAMPLE: HealthCheckResponse = {
  status: HealthCheckStatus.OK,
  info: {},
  error: {},
  details: {},
};

const DATABASE_UP = { status: HealthIndicatorStatus.UP, responseTime: 3 };
const REDIS_UP = { status: HealthIndicatorStatus.UP, responseTime: 1 };
const DISK_UP = { status: HealthIndicatorStatus.UP, responseTime: 2 };
const DATABASE_DOWN = {
  status: HealthIndicatorStatus.DOWN,
  responseTime: 2,
  message: 'connect ECONNREFUSED 127.0.0.1:5432',
};

export const READINESS_OK_EXAMPLE: HealthCheckResponse = {
  status: HealthCheckStatus.OK,
  info: { database: DATABASE_UP, redis: REDIS_UP, disk: DISK_UP },
  error: {},
  details: { database: DATABASE_UP, redis: REDIS_UP, disk: DISK_UP },
};

export const READINESS_FAILED_EXAMPLE: HealthCheckResponse = {
  status: HealthCheckStatus.ERROR,
  info: { redis: REDIS_UP, disk: DISK_UP },
  error: { database: DATABASE_DOWN },
  details: { database: DATABASE_DOWN, redis: REDIS_UP, disk: DISK_UP },
};

import { HealthCheckStatus, HealthIndicatorStatus } from '@nestjs/terminus';
import type {
  HealthCheckResponse,
  ReadinessFailure,
} from './health-response.dto';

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

export const READINESS_OK_EXAMPLE: HealthCheckResponse = {
  status: HealthCheckStatus.OK,
  info: { database: DATABASE_UP, redis: REDIS_UP, disk: DISK_UP },
  error: {},
  details: { database: DATABASE_UP, redis: REDIS_UP, disk: DISK_UP },
};

export const READINESS_FAILED_EXAMPLE: ReadinessFailure = {
  status: 'error',
  checks: { database: 'down', redis: 'up', disk: 'up' },
};

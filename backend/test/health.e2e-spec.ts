import { HttpStatus } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import {
  HealthCheckResponseSchema,
  ReadinessFailureSchema,
} from '../src/modules/health/dto/health-response.dto';
import { createTestApp, type DependencyState } from './utils/create-test-app';

const LIVENESS_PATH = '/api/v1/health';
const READINESS_PATH = '/api/v1/health/ready';

async function withApp(
  state: DependencyState,
  run: (app: NestExpressApplication) => Promise<void>,
): Promise<void> {
  const app = await createTestApp(state);
  try {
    await run(app);
  } finally {
    await app.close();
  }
}

describe('Health (e2e)', () => {
  it('GET /api/v1/health responds 200 even when dependencies are down', () =>
    withApp({ databaseUp: false, redisUp: false }, async (app) => {
      const response = await request(app.getHttpServer())
        .get(LIVENESS_PATH)
        .expect(HttpStatus.OK)
        .expect('Cache-Control', /no-store/);

      expect(HealthCheckResponseSchema.parse(response.body)).toEqual({
        status: 'ok',
        info: {},
        error: {},
        details: {},
      });
    }));

  it('GET /api/v1/health/ready responds 200 when everything is up', () =>
    withApp({ databaseUp: true, redisUp: true }, async (app) => {
      const response = await request(app.getHttpServer())
        .get(READINESS_PATH)
        .expect(HttpStatus.OK);

      const body = HealthCheckResponseSchema.parse(response.body);
      expect(body.status).toBe('ok');
      expect(body.details.database?.status).toBe('up');
      expect(body.details.redis?.status).toBe('up');
      expect(body.details.disk?.status).toBe('up');
    }));

  it('GET /api/v1/health/ready responds 503 in the unified error format when the DB is down', () =>
    withApp({ databaseUp: false, redisUp: true }, async (app) => {
      const response = await request(app.getHttpServer())
        .get(READINESS_PATH)
        .expect(HttpStatus.SERVICE_UNAVAILABLE);

      const error = ErrorResponseSchema.parse(response.body);
      expect(error.code).toBe(ErrorCode.SERVICE_UNAVAILABLE);
      const details = ReadinessFailureSchema.parse(error.details);
      expect(details).toEqual({
        status: 'error',
        checks: { database: 'down', redis: 'up', disk: 'up' },
      });
      // Текст ошибки драйвера наружу не уходит (BE-6.02).
      expect(JSON.stringify(response.body)).not.toContain('ECONNREFUSED');
    }));

  it('GET /api/v1/health/ready reports Redis outage', () =>
    withApp({ databaseUp: true, redisUp: false }, async (app) => {
      const response = await request(app.getHttpServer())
        .get(READINESS_PATH)
        .expect(HttpStatus.SERVICE_UNAVAILABLE);

      const details = ReadinessFailureSchema.parse(
        ErrorResponseSchema.parse(response.body).details,
      );
      expect(details.checks.redis).toBe('down');
    }));
});

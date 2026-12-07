import { HttpStatus } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { ErrorCode } from '../src/common/errors/error-code.enum';

const AUTH_LIMIT = 3;
const LOGIN_PATH = '/api/v1/admin/auth/login';
const LIVENESS_PATH = '/api/v1/health';

describe('Rate limiting and security headers (BE-6.02)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    // Конфигурация читается при импорте AppModule — включаем лимит до загрузки приложения.
    process.env.RATE_LIMIT_ENABLED = 'true';
    process.env.RATE_LIMIT_AUTH_MAX = String(AUTH_LIMIT);
    const { createTestApp } = await import('./utils/create-test-app.js');
    app = await createTestApp({ databaseUp: true, redisUp: true });
  });

  afterAll(async () => {
    await app.close();
    process.env.RATE_LIMIT_ENABLED = 'false';
    delete process.env.RATE_LIMIT_AUTH_MAX;
  });

  it('login: after RATE_LIMIT_AUTH_MAX attempts — 429 TOO_MANY_REQUESTS with Retry-After', async () => {
    for (let attempt = 0; attempt < AUTH_LIMIT; attempt += 1) {
      const response = await request(app.getHttpServer())
        .post(LOGIN_PATH)
        .send({});
      expect(response.status).not.toBe(HttpStatus.TOO_MANY_REQUESTS);
    }
    const blocked = await request(app.getHttpServer())
      .post(LOGIN_PATH)
      .send({})
      .expect(HttpStatus.TOO_MANY_REQUESTS);
    expect(ErrorResponseSchema.parse(blocked.body).code).toBe(
      ErrorCode.TOO_MANY_REQUESTS,
    );
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('health probes are not rate limited', async () => {
    for (let attempt = 0; attempt <= AUTH_LIMIT * 2; attempt += 1) {
      await request(app.getHttpServer())
        .get(LIVENESS_PATH)
        .expect(HttpStatus.OK);
    }
  });

  it('responses carry security headers and no X-Powered-By', async () => {
    const response = await request(app.getHttpServer())
      .get(LIVENESS_PATH)
      .expect(HttpStatus.OK);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['strict-transport-security']).toBeDefined();
    expect(response.headers['cross-origin-resource-policy']).toBe(
      'cross-origin',
    );
    expect(response.headers['x-powered-by']).toBeUndefined();
  });
});

import { HttpStatus } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import {
  ErrorResponseSchema,
  ValidationErrorDetailsSchema,
} from '../src/common/dto/error-response.dto';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { PROBE_ROUTE, PROBE_SECRET } from './fixtures/probe.controller';
import { createTestApp } from './utils/create-test-app';

const PROBE_PATH = `/api/v1/${PROBE_ROUTE}`;

describe('Errors, validation and request id (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp({ databaseUp: true, redisUp: true });
  });

  afterAll(async () => {
    await app.close();
  });

  it('accepts a valid body and returns the parsed value', async () => {
    const body = { shelf_price: 12500, availability: 'in' };

    const response = await request(app.getHttpServer())
      .post(PROBE_PATH)
      .send(body)
      .expect(HttpStatus.CREATED);

    expect(response.body).toEqual(body);
  });

  it('rejects an invalid body with 422 and per-field details', async () => {
    const response = await request(app.getHttpServer())
      .post(PROBE_PATH)
      .send({ shelf_price: 0, availability: 'maybe' })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);

    const error = ErrorResponseSchema.parse(response.body);
    expect(error.code).toBe(ErrorCode.VALIDATION_FAILED);
    const details = ValidationErrorDetailsSchema.parse(error.details);
    expect(details.fields.map((field) => field.path)).toEqual([
      'shelf_price',
      'availability',
    ]);
  });

  it('answers malformed JSON with 400 BAD_REQUEST', async () => {
    const response = await request(app.getHttpServer())
      .post(PROBE_PATH)
      .set('Content-Type', 'application/json')
      .send('{"shelf_price":')
      .expect(HttpStatus.BAD_REQUEST);

    expect(ErrorResponseSchema.parse(response.body).code).toBe(
      ErrorCode.BAD_REQUEST,
    );
  });

  it('renders domain exceptions with catalog status and texts', async () => {
    const response = await request(app.getHttpServer())
      .get(`${PROBE_PATH}/domain-error`)
      .expect(HttpStatus.CONFLICT);

    const error = ErrorResponseSchema.parse(response.body);
    expect(error.code).toBe(ErrorCode.TASK_LOCKED);
    expect(error.message_ru).not.toBe('');
    expect(error.details).toEqual({ task_id: 't-1' });
  });

  it('hides unexpected errors behind 500 without leaking details', async () => {
    const response = await request(app.getHttpServer())
      .get(`${PROBE_PATH}/crash`)
      .expect(HttpStatus.INTERNAL_SERVER_ERROR);

    const error = ErrorResponseSchema.parse(response.body);
    expect(error.code).toBe(ErrorCode.INTERNAL_ERROR);
    expect(error.details).toBeNull();
    expect(response.text).not.toContain(PROBE_SECRET);
  });

  it('answers unknown routes with 404 NOT_FOUND', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/does-not-exist')
      .expect(HttpStatus.NOT_FOUND);

    expect(ErrorResponseSchema.parse(response.body).code).toBe(
      ErrorCode.NOT_FOUND,
    );
  });

  it('echoes a client X-Request-Id and generates one otherwise', async () => {
    const server = app.getHttpServer();

    await request(server)
      .get('/api/v1/health')
      .set(HttpHeader.RequestId, 'client-req-1')
      .expect(HttpHeader.RequestId, 'client-req-1');

    const generated = await request(server).get('/api/v1/health');
    expect(generated.headers[HttpHeader.RequestId.toLowerCase()]).toMatch(
      /^[0-9a-f-]{36}$/,
    );
  });
});

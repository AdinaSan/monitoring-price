import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import SwaggerParser from '@apidevtools/swagger-parser';
import { HttpStatus } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { z } from 'zod';
import {
  API_DOCS_JSON_PATH,
  API_DOCS_PATH,
  APP_PATH_PREFIX,
} from '../src/common/constants/api.constants';
import { SecurityScheme } from '../src/common/constants/auth.constants';
import { findCommercialFieldsInAppResponses } from '../src/common/security/commercial-fields.openapi';
import { auditOpenApi } from '../src/common/swagger/openapi-audit';
import { createTestApp } from './utils/create-test-app';

/** Минимальная форма документа, которую проверяет тест. */
const OpenApiShapeSchema = z.object({
  openapi: z.string(),
  paths: z.record(z.string(), z.unknown()),
  components: z.object({
    schemas: z.record(z.string(), z.unknown()),
    securitySchemes: z.record(z.string(), z.unknown()),
  }),
});

const ADMIN_PATH_PREFIX = '/api/v1/admin/';
const TEST_PROBE_PATH = '/api/v1/test-probe';
const PUBLIC_ADMIN_OPERATIONS = [
  'POST /api/v1/admin/auth/login',
  'POST /api/v1/admin/auth/logout',
];

const AdminPathsSchema = z.object({
  paths: z.record(
    z.string(),
    z.record(
      z.string(),
      z.object({
        security: z.array(z.record(z.string(), z.unknown())).optional(),
      }),
    ),
  ),
});

describe('API docs (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp({ databaseUp: true, redisUp: true });
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves a valid OpenAPI document', async () => {
    const response = await request(app.getHttpServer())
      .get(API_DOCS_JSON_PATH)
      .expect(HttpStatus.OK)
      .expect('Content-Type', /json/);

    const document = OpenApiShapeSchema.parse(response.body);
    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining(['/api/v1/health', '/api/v1/health/ready']),
    );
    expect(Object.keys(document.components.schemas)).toEqual(
      expect.arrayContaining([
        'ErrorResponse',
        'ValidationErrorDetails',
        'HealthCheckResponse',
      ]),
    );
    expect(Object.keys(document.components.securitySchemes).sort()).toEqual(
      Object.values(SecurityScheme).sort(),
    );
    // Валидируем ровно то, что отдал сервер (по пути к файлу — без приведения типов).
    const file = join(
      await mkdtemp(join(tmpdir(), 'openapi-')),
      'openapi.json',
    );
    await writeFile(file, response.text);
    await expect(SwaggerParser.validate(file)).resolves.toBeDefined();
  });

  it('never exposes purchase price or turnover in Mini App responses (BE-1.07)', async () => {
    const response = await request(app.getHttpServer()).get(API_DOCS_JSON_PATH);

    expect(
      findCommercialFieldsInAppResponses(response.body, APP_PATH_PREFIX),
    ).toEqual([]);
  });

  it('documents every operation and schema field: descriptions, examples, errors (BE-5.15)', async () => {
    const response = await request(app.getHttpServer()).get(API_DOCS_JSON_PATH);

    const issues = auditOpenApi(
      z.record(z.string(), z.unknown()).parse(response.body),
    );
    // ProbeController есть только в тестовом приложении (ошибки и пайпы), в API его нет.
    expect(issues.filter((issue) => !issue.includes(TEST_PROBE_PATH))).toEqual(
      [],
    );
  });

  it('protects every admin operation with the session cookie, except login and logout', async () => {
    const response = await request(app.getHttpServer()).get(API_DOCS_JSON_PATH);
    const document = AdminPathsSchema.parse(response.body);

    const unprotected = Object.entries(document.paths)
      .filter(([path]) => path.startsWith(ADMIN_PATH_PREFIX))
      .flatMap(([path, operations]) =>
        Object.entries(operations)
          .filter(
            ([, operation]) =>
              !operation.security?.some(
                (item) => SecurityScheme.AdminSession in item,
              ),
          )
          .map(([method]) => `${method.toUpperCase()} ${path}`),
      );
    expect(unprotected.sort()).toEqual(PUBLIC_ADMIN_OPERATIONS);
  });

  it('serves the Scalar UI', async () => {
    const response = await request(app.getHttpServer())
      .get(API_DOCS_PATH)
      .expect(HttpStatus.OK)
      .expect('Content-Type', /html/);

    expect(response.text).toContain(API_DOCS_JSON_PATH);
  });
});

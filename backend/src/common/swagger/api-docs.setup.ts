import { HttpStatus, type INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import { API_DOCS_JSON_PATH, API_DOCS_PATH } from '../constants/api.constants';

/**
 * Публикует документацию:
 * - `GET /api/docs` — Scalar UI;
 * - `GET /api/docs/openapi.json` — OpenAPI-документ.
 */
export function setupApiDocs(
  app: INestApplication,
  document: OpenAPIObject,
): void {
  const httpAdapter = app.getHttpAdapter();
  httpAdapter.get(
    API_DOCS_JSON_PATH,
    (_request: unknown, response: unknown) => {
      httpAdapter.reply(response, document, HttpStatus.OK);
    },
  );
  httpAdapter.get(API_DOCS_PATH, apiReference({ url: API_DOCS_JSON_PATH }));
}

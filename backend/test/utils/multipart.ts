import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { HttpHeader } from '../../src/common/constants/http-headers.constants';
import { ADMIN_API } from './admin-client';
import { ADMIN_ORIGIN } from './create-db-test-app';

/** Загрузка файла multipart (`file` + текстовые поля) в API админки. */
export function uploadFile(
  app: NestExpressApplication,
  cookie: string,
  path: string,
  file: { content: Buffer; name: string },
  fields: Readonly<Record<string, string>> = {},
): request.Test {
  const call = request(app.getHttpServer())
    .post(`${ADMIN_API}${path}`)
    .set(HttpHeader.Cookie, cookie)
    .set(HttpHeader.Origin, ADMIN_ORIGIN);
  for (const [name, value] of Object.entries(fields)) {
    void call.field(name, value);
  }
  return call.attach('file', file.content, file.name);
}

import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { HttpHeader } from '../../src/common/constants/http-headers.constants';
import { ADMIN_ORIGIN } from './create-db-test-app';

export const ADMIN_API = '/api/v1/admin';

/** HTTP-клиент админки с cookie сессии и Origin (CSRF) для изменяющих запросов. */
export function adminClient(app: NestExpressApplication, cookie: string) {
  const http = () => request(app.getHttpServer());
  const url = (path: string) => `${ADMIN_API}${path}`;
  return {
    get: (path: string) => http().get(url(path)).set(HttpHeader.Cookie, cookie),
    post: (path: string, body: object = {}) =>
      http()
        .post(url(path))
        .set(HttpHeader.Cookie, cookie)
        .set(HttpHeader.Origin, ADMIN_ORIGIN)
        .send(body),
    put: (path: string, body: object) =>
      http()
        .put(url(path))
        .set(HttpHeader.Cookie, cookie)
        .set(HttpHeader.Origin, ADMIN_ORIGIN)
        .send(body),
    patch: (path: string, body: object) =>
      http()
        .patch(url(path))
        .set(HttpHeader.Cookie, cookie)
        .set(HttpHeader.Origin, ADMIN_ORIGIN)
        .send(body),
    delete: (path: string) =>
      http()
        .delete(url(path))
        .set(HttpHeader.Cookie, cookie)
        .set(HttpHeader.Origin, ADMIN_ORIGIN),
  };
}

export type AdminClient = ReturnType<typeof adminClient>;

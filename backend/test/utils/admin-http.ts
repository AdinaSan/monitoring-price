import request from 'supertest';
import { z } from 'zod';
import { HttpHeader } from '../../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../../src/common/dto/error-response.dto';
import { ADMIN_ORIGIN, type DbTestApp } from './create-db-test-app';

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** Запросы к API админки с cookie сессии и Origin (CSRF). */
export function adminHttp(ctx: () => DbTestApp) {
  return (
    method: HttpMethod,
    path: string,
    cookie: string,
    body?: object,
  ): request.Test => {
    const call = request(ctx().app.getHttpServer())
      [method](`/api/v1/admin${path}`)
      .set(HttpHeader.Cookie, cookie)
      .set(HttpHeader.Origin, ADMIN_ORIGIN);
    return body === undefined ? call : call.send(body);
  };
}

export const errorOf = (body: unknown) => ErrorResponseSchema.parse(body);

const IdSchema = z.object({ id: z.uuid() });
const ItemsSchema = z.object({ items: z.array(IdSchema) });

export const idOf = (body: unknown): string => IdSchema.parse(body).id;
export const idsOf = (body: unknown): string[] =>
  ItemsSchema.parse(body).items.map((item) => item.id);

/** Элементы `items` ответа-списка, разобранные схемой элемента (без приведения типов). */
export const itemsOf = <T extends z.ZodType>(body: unknown, item: T) =>
  z.object({ items: z.array(item) }).parse(body).items;

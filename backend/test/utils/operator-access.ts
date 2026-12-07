import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { HttpHeader } from '../../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../../src/common/dto/error-response.dto';
import { AccessEventPageSchema } from '../../src/modules/access-journal/dto/access-event.dto';
import { ActivationResultSchema } from '../../src/modules/bot-internal/dto/bot-internal.dto';
import { signInitData } from '../../src/common/testing/telegram-init-data';
import { ADMIN_ORIGIN } from './create-db-test-app';

export const OPERATORS_PATH = '/api/v1/admin/operators';
export const BOT_PATH = '/api/v1/internal/bot';
export const APP_PATH = '/api/v1/app';

const START_PARAM = 'start';

/** Значение переменной окружения e2e (test/setup-env.ts) или ошибка. */
export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (value === undefined) {
    throw new Error(`${name} is not set for e2e`);
  }
  return value;
}

/** Токен из ссылки `https://t.me/<бот>?start=<токен>`. */
export function tokenOf(link: string): string {
  const token = new URL(link).searchParams.get(START_PARAM);
  if (token === null) {
    throw new Error(`No start token in ${link}`);
  }
  return token;
}

export const errorOf = (body: unknown) => ErrorResponseSchema.parse(body);

/** HTTP-помощники трёх клиентов: админка (cookie), бот (сервисный токен), Mini App (Bearer). */
export function clients(app: NestExpressApplication) {
  const http = () => request(app.getHttpServer());
  const internalToken = requiredEnv('INTERNAL_API_TOKEN');
  const botToken = requiredEnv('TELEGRAM_BOT_TOKEN');
  const adminGet = (path: string, cookie: string) =>
    http().get(path).set(HttpHeader.Cookie, cookie);
  const botPost = (path: string, body: object) =>
    http()
      .post(`${BOT_PATH}${path}`)
      .set(HttpHeader.InternalToken, internalToken)
      .send(body);
  return {
    http,
    admin: {
      get: adminGet,
      journal: async (operatorId: string, cookie: string) =>
        AccessEventPageSchema.parse(
          (
            await adminGet(
              `${OPERATORS_PATH}/${operatorId}/access-events`,
              cookie,
            )
          ).body,
        ),
      post: (path: string, cookie: string, body: object = {}) =>
        http()
          .post(path)
          .set(HttpHeader.Cookie, cookie)
          .set(HttpHeader.Origin, ADMIN_ORIGIN)
          .send(body),
    },
    bot: {
      get: (path: string) =>
        http()
          .get(`${BOT_PATH}${path}`)
          .set(HttpHeader.InternalToken, internalToken),
      post: botPost,
      activate: async (body: object) =>
        ActivationResultSchema.parse((await botPost('/activate', body)).body),
      put: (path: string, body: object) =>
        http()
          .put(`${BOT_PATH}${path}`)
          .set(HttpHeader.InternalToken, internalToken)
          .send(body),
    },
    app: {
      login: (initData: string) =>
        http().post(`${APP_PATH}/auth/telegram`).send({ init_data: initData }),
      get: (path: string, token: string) =>
        http()
          .get(`${APP_PATH}${path}`)
          .set(HttpHeader.Authorization, `Bearer ${token}`),
      put: (path: string, token: string, body: object) =>
        http()
          .put(`${APP_PATH}${path}`)
          .set(HttpHeader.Authorization, `Bearer ${token}`)
          .send(body),
    },
    initData: (telegramId: number, authDate: Date) =>
      signInitData({ telegramId, authDate }, botToken),
  };
}

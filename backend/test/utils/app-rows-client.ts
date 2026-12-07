import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { HttpHeader } from '../../src/common/constants/http-headers.constants';
import { addMs, MS_PER_MINUTE } from '../../src/common/time/clock';
import { taskLocks } from '../../src/database/schema';
import { AppSessionsService } from '../../src/modules/app-auth/app-sessions.service';
import type { DbTestApp } from './create-db-test-app';

export const APP_API = '/api/v1/app';
/** Параметр `lock_timeout_minutes` по умолчанию (сид). */
export const LOCK_TIMEOUT_MINUTES = 180;

/** Bearer-сессия Mini App оператора без входа через Telegram. */
export async function operatorToken(
  ctx: DbTestApp,
  operatorId: string,
): Promise<string> {
  const session = await ctx.app.get(AppSessionsService).create(operatorId, {
    ip: null,
    userAgent: null,
    requestId: null,
  });
  return session.token;
}

/**
 * Блокировка маркета вставляется напрямую: `POST /app/tasks/{id}/take` строит модуль app-tasks.
 * `lockedAt` — сейчас по управляемым часам, срок — по таймауту.
 */
export async function insertLock(
  ctx: DbTestApp,
  taskId: string,
  operatorId: string,
  at: Date = ctx.clock.now(),
) {
  const [lock] = await ctx.database.db
    .insert(taskLocks)
    .values({
      taskId,
      lockedBy: operatorId,
      lockedAt: at,
      lastActivityAt: at,
      expiresAt: addMs(at, LOCK_TIMEOUT_MINUTES * MS_PER_MINUTE),
    })
    .returning();
  if (lock === undefined) {
    throw new Error('Lock insert returned no row');
  }
  return lock;
}

/** HTTP-клиент Mini App: строки задания, сохранение строки, «Актуально». */
export function appRowsClient(app: NestExpressApplication, token: string) {
  const http = () => request(app.getHttpServer());
  const auth = `Bearer ${token}`;
  return {
    list: (taskId: string, query = '') =>
      http()
        .get(`${APP_API}/tasks/${taskId}/rows${query}`)
        .set(HttpHeader.Authorization, auth),
    patch: (rowId: string, body: object, key: string | null = randomUUID()) => {
      const call = http()
        .patch(`${APP_API}/rows/${rowId}`)
        .set(HttpHeader.Authorization, auth);
      return (
        key === null ? call : call.set(HttpHeader.IdempotencyKey, key)
      ).send(body);
    },
    actual: (body: object, key: string = randomUUID()) =>
      http()
        .post(`${APP_API}/rows/actual`)
        .set(HttpHeader.Authorization, auth)
        .set(HttpHeader.IdempotencyKey, key)
        .send(body),
  };
}

export type AppRowsClient = ReturnType<typeof appRowsClient>;

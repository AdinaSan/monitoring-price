import { request as httpRequest, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { DomainEventBus } from '../src/common/events/domain-event-bus';
import { DomainEventType } from '../src/common/events/domain-events';
import { MS_PER_MINUTE } from '../src/common/time/clock';
import { botOutbox, users } from '../src/database/schema';
import { BotOutboxPublisher } from '../src/modules/bot-outbox/bot-outbox.publisher';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  type AppRowsFixture,
  CURRENT_WAVE_START,
  seedAppRowsFixture,
} from './fixtures/app-rows-fixture';
import { APP_API, operatorToken } from './utils/app-rows-client';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { FAKE_STREAM_ENTRIES } from './utils/fake-redis';

const TELEGRAM_ID = 700_100_200;
const SSE_WAIT_MS = 5_000;
const INTERNAL_BOT = '/api/v1/internal/bot/users';
const internalToken = process.env.INTERNAL_API_TOKEN ?? '';

/** Открыть SSE и ждать, пока в потоке не появится `event: <name>`. */
function openStream(port: number, path: string, cookie: string) {
  let buffer = '';
  let response: IncomingMessage | undefined;
  const req = httpRequest({
    host: '127.0.0.1',
    port,
    path,
    headers: { Cookie: cookie },
  });
  const opened = new Promise<IncomingMessage>((resolve) => {
    req.on('response', (res) => {
      response = res;
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => {
        buffer += chunk;
      });
      resolve(res);
    });
  });
  req.end();
  const waitFor = async (event: string) => {
    const deadline = Date.now() + SSE_WAIT_MS;
    while (!buffer.includes(`event: ${event}`)) {
      if (Date.now() > deadline) throw new Error(`no ${event} in: ${buffer}`);
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return buffer;
  };
  return {
    opened,
    waitFor,
    close: () => {
      response?.destroy();
      req.destroy();
    },
  };
}

describe('SSE and bot outbox (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: AppRowsFixture;
  let port: number;
  const http = () => request(ctx.app.getHttpServer());

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(new Date(CURRENT_WAVE_START.getTime() + 60 * MS_PER_MINUTE));
    fx = await seedAppRowsFixture(ctx);
    await ctx.app.listen(0, '127.0.0.1');
    const address: AddressInfo | string | null = ctx.app
      .getHttpServer()
      .address();
    port = typeof address === 'object' && address !== null ? address.port : 0;
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('the office stream gets task.locked when an operator takes a market', async () => {
    const cookie = await loginAs(ctx.app, LOGINS.manager);
    const stream = openStream(port, '/api/v1/admin/events', cookie);
    const res = await stream.opened;
    expect(res.statusCode).toBe(HttpStatus.OK);
    expect(res.headers['content-type']).toContain('text/event-stream');
    const token = await operatorToken(ctx, fx.operators.a);
    await http()
      .post(`${APP_API}/tasks/${fx.task.id}/take`)
      .set(HttpHeader.Authorization, `Bearer ${token}`)
      .send({})
      .expect(HttpStatus.OK);
    const body = await stream.waitFor('task.locked');
    expect(body).toContain(fx.task.id);
    stream.close();
  });

  it('«Новое задание»: one outbox record per operator per wave, drained to the stream', async () => {
    await ctx.database.db
      .update(users)
      .set({ telegramId: TELEGRAM_ID })
      .where(eq(users.id, fx.operators.a));
    const event = {
      type: DomainEventType.TasksAssigned,
      waveId: fx.task.waveId,
      operatorId: fx.operators.a,
      taskIds: [fx.task.id],
      occurredAt: ctx.clock.now().toISOString(),
    } as const;
    const bus = ctx.app.get(DomainEventBus);
    await bus.publish(event);
    await bus.publish(event);
    const records = await ctx.database.db
      .select()
      .from(botOutbox)
      .where(eq(botOutbox.userId, fx.operators.a));
    expect(records).toHaveLength(1);
    expect(records[0]?.payload).toMatchObject({
      wave_number: '2026-W51',
      basket_name: 'KVI',
      tasks: [{ task_id: fx.task.id, store_name: 'Makro Чиланзар' }],
    });

    const drained = await ctx.app.get(BotOutboxPublisher).drain();
    expect(drained.published).toBe(1);
    const entry = FAKE_STREAM_ENTRIES.at(-1) ?? [];
    expect(entry[0]).toBe('pm:bot:outbox');
    expect(entry).toEqual(expect.arrayContaining(['type', 'task.assigned']));
    expect(entry).toEqual(
      expect.arrayContaining(['telegram_id', String(TELEGRAM_ID)]),
    );
    expect((await ctx.app.get(BotOutboxPublisher).drain()).published).toBe(0);
  });

  it('a blocked bot gets no new notifications until unblocked', async () => {
    const block = () =>
      http()
        .post(`${INTERNAL_BOT}/${String(TELEGRAM_ID)}/blocked`)
        .set(HttpHeader.InternalToken, internalToken);
    await block().expect(HttpStatus.NO_CONTENT);
    await block().expect(HttpStatus.NO_CONTENT);
    await http()
      .post(`${INTERNAL_BOT}/1/blocked`)
      .set(HttpHeader.InternalToken, internalToken)
      .expect(HttpStatus.NOT_FOUND);
    await http()
      .post(`${INTERNAL_BOT}/${String(TELEGRAM_ID)}/blocked`)
      .expect(HttpStatus.UNAUTHORIZED);

    await ctx.database.db
      .delete(botOutbox)
      .where(eq(botOutbox.userId, fx.operators.a));
    await ctx.app.get(DomainEventBus).publish({
      type: DomainEventType.TasksAssigned,
      waveId: fx.task.waveId,
      operatorId: fx.operators.a,
      taskIds: [fx.task.id],
      occurredAt: ctx.clock.now().toISOString(),
    });
    const [user] = await ctx.database.db
      .select({ blocked: users.botBlockedAt })
      .from(users)
      .where(eq(users.id, fx.operators.a));
    expect(user?.blocked).not.toBeNull();
    expect(
      await ctx.database.db
        .select()
        .from(botOutbox)
        .where(eq(botOutbox.userId, fx.operators.a)),
    ).toHaveLength(0);

    await http()
      .delete(`${INTERNAL_BOT}/${String(TELEGRAM_ID)}/blocked`)
      .set(HttpHeader.InternalToken, internalToken)
      .expect(HttpStatus.NO_CONTENT);
  });
});

import { HttpStatus } from '@nestjs/common';
import { and, eq, ne } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { BotOutboxType, MarketStatus, RowStatus } from '../src/common/enums';
import { botOutbox, taskRows, tasks, users } from '../src/database/schema';
import { AppConfigService } from '../src/config/app-config.service';
import {
  localDateOf,
  startOfLocalDay,
} from '../src/modules/waves/schedule/time-zone';
import { ThanksDigestScheduler } from '../src/modules/bot-outbox/thanks-digest/thanks-digest.scheduler';
import { LOGINS } from './fixtures/admin-fixtures';
import { seedAppRowsFixture } from './fixtures/app-rows-fixture';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const ROWS = '/api/v1/admin/rows';
const OPERATOR_TELEGRAM_ID = 700_300_777;
/** 23:59 местных суток: время сводки (19:00) прошло, события теста внутри дня. */
const LATE_EVENING_MS = (23 * 60 + 59) * 60_000;

describe('Thanks digest at 19:00 (BE-4.08, e2e, PGlite)', () => {
  let ctx: DbTestApp;

  beforeAll(async () => {
    ctx = await createDbTestApp();
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('thanks from the office → one thanks.digest per operator with accepted and thanks counts', async () => {
    const fx = await seedAppRowsFixture(ctx);
    const { db } = ctx.database;
    const operatorId = fx.operators.a;
    const [row] = await db
      .select({ id: taskRows.id })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .where(
        and(
          eq(tasks.status, MarketStatus.Collected),
          ne(taskRows.status, RowStatus.NotMarked),
        ),
      )
      .limit(1);
    if (row === undefined)
      throw new Error('no marked row in a collected market');
    // Цену ввёл оператор A (фикстура не заполняет entered_by).
    await db
      .update(taskRows)
      .set({ enteredBy: operatorId, enteredAt: new Date() })
      .where(eq(taskRows.id, row.id));
    await db
      .update(users)
      .set({ telegramId: OPERATOR_TELEGRAM_ID })
      .where(eq(users.id, operatorId));
    const manager = await loginAs(ctx.app, LOGINS.manager);
    await request(ctx.app.getHttpServer())
      .post(`${ROWS}/${row.id}/thanks`)
      .set(HttpHeader.Cookie, manager)
      .send({ comment: 'Отличные фото' })
      .expect(HttpStatus.OK);

    const scheduler = ctx.app.get(ThanksDigestScheduler);
    const timeZone = ctx.app.get(AppConfigService).get('APP_TZ');
    const today = startOfLocalDay(localDateOf(new Date(), timeZone), timeZone);
    const evening = new Date(today.getTime() + LATE_EVENING_MS);
    await scheduler.run(evening);

    const digests = await db
      .select({ payload: botOutbox.payload, userId: botOutbox.userId })
      .from(botOutbox)
      .where(eq(botOutbox.type, BotOutboxType.ThanksDigest));
    expect(digests.map((item) => item.userId)).toEqual([operatorId]);
    expect(digests[0]?.payload).toMatchObject({ thanks: 1 });
  });
});

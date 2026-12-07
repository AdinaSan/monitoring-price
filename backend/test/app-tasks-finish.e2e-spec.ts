import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import {
  BotOutboxType,
  MarketStatus,
  RowAvailability,
} from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { MS_PER_MINUTE } from '../src/common/time/clock';
import { botOutbox, tasks, users } from '../src/database/schema';
import { FinishSummarySchema } from '../src/modules/app-tasks/dto/finish-summary.dto';
import { CollectionTicker } from '../src/modules/queue/collection-ticker.service';
import {
  type AppRowsFixture,
  CURRENT_WAVE_START,
  seedAppRowsFixture,
} from './fixtures/app-rows-fixture';
import { APP_API, appRowsClient, operatorToken } from './utils/app-rows-client';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
} from './utils/create-db-test-app';

const TELEGRAM_ID = 700_300_400;
const WORK_MINUTES = 40;
/** Внутри окна напоминания: таймаут 180 мин, напоминание за 15. */
const IDLE_BEFORE_REMINDER_MINUTES = 170;
const TELEGRAM_ID_B = 700_300_401;

describe('Mini App: finish collection (BE-4.07, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: AppRowsFixture;
  let token: string;
  const post = (path: string) =>
    request(ctx.app.getHttpServer())
      .post(`${APP_API}${path}`)
      .set(HttpHeader.Authorization, `Bearer ${token}`)
      .send({});

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(new Date(CURRENT_WAVE_START.getTime() + 60 * MS_PER_MINUTE));
    fx = await seedAppRowsFixture(ctx);
    token = await operatorToken(ctx, fx.operators.a);
    await ctx.database.db
      .update(users)
      .set({ telegramId: TELEGRAM_ID })
      .where(eq(users.id, fx.operators.a));
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('refuses to finish a market I do not hold', async () => {
    const res = await post(`/tasks/${fx.task.id}/finish`).expect(
      HttpStatus.CONFLICT,
    );
    expect(ErrorResponseSchema.parse(res.body).code).toBe(
      ErrorCode.TASK_NOT_LOCKED_BY_YOU,
    );
  });

  it('finishes with not-marked rows: summary, «Собрано», lock released, summary to the bot', async () => {
    await post(`/tasks/${fx.task.id}/take`).expect(HttpStatus.OK);
    await appRowsClient(ctx.app, token)
      .patch(fx.rows.milk, {
        version: 1,
        availability: RowAvailability.InStock,
        shelf_price: 14_500,
      })
      .expect(HttpStatus.OK);
    ctx.clock.advance(WORK_MINUTES * MS_PER_MINUTE);

    const summary = FinishSummarySchema.parse(
      (await post(`/tasks/${fx.task.id}/finish`).expect(HttpStatus.OK)).body,
    );
    expect(summary).toMatchObject({
      status: MarketStatus.Collected,
      total: 5,
      marked: 2,
      not_marked: 3,
      photos: 0,
      duration_minutes: WORK_MINUTES,
    });
    const [task] = await ctx.database.db
      .select()
      .from(tasks)
      .where(eq(tasks.id, fx.task.id));
    expect(task?.status).toBe(MarketStatus.Collected);

    const repeat = FinishSummarySchema.parse(
      (await post(`/tasks/${fx.task.id}/finish`).expect(HttpStatus.OK)).body,
    );
    expect(repeat.marked).toBe(2);

    const outbox = await ctx.database.db
      .select()
      .from(botOutbox)
      .where(eq(botOutbox.userId, fx.operators.a));
    expect(outbox.map((row) => row.type)).toContain(
      BotOutboxType.CollectionSummary,
    );
    expect(
      outbox.find((row) => row.type === BotOutboxType.CollectionSummary)
        ?.payload,
    ).toMatchObject({
      done: 2,
      total: 5,
    });
  });

  it('15 minutes before auto-release the operator gets lock.reminder in the bot queue', async () => {
    await ctx.database.db
      .update(users)
      .set({ telegramId: TELEGRAM_ID_B })
      .where(eq(users.id, fx.operators.b));
    const tokenB = await operatorToken(ctx, fx.operators.b);
    await request(ctx.app.getHttpServer())
      .post(`${APP_API}/tasks/${fx.otherTaskId}/take`)
      .set(HttpHeader.Authorization, `Bearer ${tokenB}`)
      .send({})
      .expect(HttpStatus.OK);
    ctx.clock.advance(IDLE_BEFORE_REMINDER_MINUTES * MS_PER_MINUTE);
    const tick = await ctx.app.get(CollectionTicker).run();
    expect(tick.locks.reminded).toBe(1);
    const outbox = await ctx.database.db
      .select()
      .from(botOutbox)
      .where(eq(botOutbox.userId, fx.operators.b));
    expect(outbox.map((row) => row.type)).toEqual([BotOutboxType.LockReminder]);
    expect(outbox[0]?.payload).toMatchObject({ task_id: fx.otherTaskId });
  });
});

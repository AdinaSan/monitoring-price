import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { ChangeSource, RowEventAction, RowStatus } from '../src/common/enums';
import { MS_PER_MINUTE } from '../src/common/time/clock';
import { rowEvents, taskRows } from '../src/database/schema';
import { TaskRowsResponseSchema } from '../src/modules/app-rows/dto/task-rows.dto';
import { ReturnReason } from '../src/modules/review/review.enums';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  type AppRowsFixture,
  CURRENT_WAVE_START,
  seedAppRowsFixture,
} from './fixtures/app-rows-fixture';
import {
  type AppRowsClient,
  appRowsClient,
  operatorToken,
} from './utils/app-rows-client';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
} from './utils/create-db-test-app';

const RETURN_COMMENT = 'Цена на фото 12 900, в строке 129 000. Уточните.';
const REVIEWER_NAME = `Test ${LOGINS.manager}`;
const RETURN_MINUTES = 20;

describe('Mini App rows: office feedback (WA-4.08, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: AppRowsFixture;
  let a: AppRowsClient;

  const event = (
    rowId: string,
    action: RowEventAction,
    rowVersion: number,
    extra: { comment?: string; reason?: string; minutes: number },
  ) =>
    ctx.database.db.insert(rowEvents).values({
      rowId,
      actorId: ctx.fixtures.users.manager,
      action,
      source: ChangeSource.Admin,
      comment: extra.comment ?? null,
      reason: extra.reason ?? null,
      rowVersion,
      createdAt: new Date(
        CURRENT_WAVE_START.getTime() + extra.minutes * MS_PER_MINUTE,
      ),
    });

  const rowsById = async () => {
    const list = TaskRowsResponseSchema.parse(
      (await a.list(fx.task.id).expect(HttpStatus.OK)).body,
    );
    return new Map(list.rows.map((row) => [row.id, row]));
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(new Date(CURRENT_WAVE_START.getTime() + 60 * MS_PER_MINUTE));
    fx = await seedAppRowsFixture(ctx);
    a = appRowsClient(ctx.app, await operatorToken(ctx, fx.operators.a));
    await ctx.database.db
      .update(taskRows)
      .set({ status: RowStatus.Rework })
      .where(eq(taskRows.id, fx.rows.milk));
    await event(fx.rows.milk, RowEventAction.Return, 2, {
      comment: 'Старый комментарий',
      reason: ReturnReason.Photo,
      minutes: 10,
    });
    await event(fx.rows.milk, RowEventAction.Return, 3, {
      comment: RETURN_COMMENT,
      reason: ReturnReason.Price,
      minutes: RETURN_MINUTES,
    });
    await event(fx.rows.checked, RowEventAction.Edit, 4, { minutes: 30 });
    await event(fx.rows.checked, RowEventAction.Accept, 4, { minutes: 30 });
    await event(fx.rows.checked, RowEventAction.Thanks, 4, { minutes: 31 });
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('gives the last return with reason, author and time for a row in rework', async () => {
    const milk = (await rowsById()).get(fx.rows.milk);
    expect(milk).toMatchObject({
      status: RowStatus.Rework,
      office_comment: RETURN_COMMENT,
      office_return_reason: ReturnReason.Price,
      office_comment_author: REVIEWER_NAME,
      office_comment_at: new Date(
        CURRENT_WAVE_START.getTime() + RETURN_MINUTES * MS_PER_MINUTE,
      ).toISOString(),
      office_edited: false,
      office_thanks: null,
    });
  });

  it('marks a price edited by the office and carries the thanks', async () => {
    const checked = (await rowsById()).get(fx.rows.checked);
    expect(checked).toMatchObject({
      status: RowStatus.OfficeChecked,
      editable: false,
      office_comment: null,
      office_return_reason: null,
      office_edited: true,
      office_thanks: { author: REVIEWER_NAME, comment: null },
    });
  });

  it('keeps other rows free of office feedback', async () => {
    const kefir = (await rowsById()).get(fx.rows.kefir);
    expect(kefir).toMatchObject({
      office_comment: null,
      office_return_reason: null,
      office_edited: false,
      office_thanks: null,
    });
  });
});

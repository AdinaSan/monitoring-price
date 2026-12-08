import { HttpStatus } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { Locale } from '../src/common/constants/locale.constants';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { MarketStatus, RowStatus, UserRole } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { hashPassword } from '../src/common/security/password-hasher';
import { taskRows, tasks, userRegions, users } from '../src/database/schema';
import { ApproveBlock } from '../src/modules/review/review.enums';
import { ReviewRowStateSchema } from '../src/modules/review/dto/review-actions.dto';
import {
  ReviewRowListSchema,
  ReviewStoreListSchema,
} from '../src/modules/review/dto/review-views.dto';
import { LOGINS, TEST_PASSWORD } from './fixtures/admin-fixtures';
import { one } from './fixtures/app-rows-catalog';
import { seedAppRowsFixture } from './fixtures/app-rows-fixture';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const REVIEW = '/api/v1/admin/review/stores';
const ROWS = '/api/v1/admin/rows';
const SECOND_MANAGER = 'b.tursunov';
const errorOf = (body: unknown) => ErrorResponseSchema.parse(body);

/**
 * ТЗ §11, админка: «Два менеджера правят одну строку» (второй получает 409 и актуальную версию),
 * «Утверждающий пытается утвердить свою проверку» (кнопка недоступна — `approve_block = four_eyes`,
 * сервер отвечает 403).
 */
describe('Negative scenarios: concurrent review and four eyes (§11, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let first: string;
  let second: string;
  let superadmin: string;
  let approver: string;
  let taskId: string;
  let waveId: string;
  const http = () => request(ctx.app.getHttpServer());
  const post = (cookie: string, path: string, body: object = {}) =>
    http().post(path).set(HttpHeader.Cookie, cookie).send(body);
  const storeFor = async (cookie: string) => {
    const res = await http()
      .get(REVIEW)
      .query({ wave_id: waveId })
      .set(HttpHeader.Cookie, cookie)
      .expect(HttpStatus.OK);
    const item = ReviewStoreListSchema.parse(res.body).items.find(
      (store) => store.task_id === taskId,
    );
    if (item === undefined) throw new Error('no market in review');
    return item;
  };
  const rowAt = async (price: number) => {
    const res = await http()
      .get(`${REVIEW}/${taskId}/rows`)
      .set(HttpHeader.Cookie, first)
      .expect(HttpStatus.OK);
    const row = ReviewRowListSchema.parse(res.body).items.find(
      (item) => item.shelf_price === price,
    );
    if (row === undefined) throw new Error(`no row at ${String(price)}`);
    return row;
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    await seedAppRowsFixture(ctx);
    const { db } = ctx.database;
    const manager2 = one(
      await db
        .insert(users)
        .values({
          login: SECOND_MANAGER,
          role: UserRole.Manager,
          fullName: 'Бахтиёр Турсунов',
          email: `${SECOND_MANAGER}@korzinka.test`,
          passwordHash: await hashPassword(TEST_PASSWORD),
          locale: Locale.Ru,
        })
        .returning(),
    );
    await db
      .insert(userRegions)
      .values({ userId: manager2.id, regionId: ctx.fixtures.regions.tashkent });
    first = await loginAs(ctx.app, LOGINS.manager);
    second = await loginAs(ctx.app, SECOND_MANAGER);
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    approver = await loginAs(ctx.app, LOGINS.approver);
    const collected = one(
      await db
        .select({ id: tasks.id, waveId: tasks.waveId })
        .from(tasks)
        .where(eq(tasks.status, MarketStatus.Collected)),
    );
    taskId = collected.id;
    waveId = collected.waveId;
    // Неотмеченные SKU → «Актуально»: маркет можно передать на утверждение (Q-51).
    await db
      .update(taskRows)
      .set({ status: RowStatus.Actual })
      .where(
        and(
          eq(taskRows.taskId, taskId),
          eq(taskRows.status, RowStatus.NotMarked),
        ),
      );
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('two managers fix the same row: the second gets 409 with the current version', async () => {
    const seen = await rowAt(9_000);
    const winner = ReviewRowStateSchema.parse(
      (
        await post(first, `${ROWS}/${seen.id}/accept`, {
          version: seen.version,
          shelf_price: 9_100,
        }).expect(HttpStatus.OK)
      ).body,
    );
    const late = await post(second, `${ROWS}/${seen.id}/accept`, {
      version: seen.version,
      shelf_price: 9_200,
    }).expect(HttpStatus.CONFLICT);
    expect(errorOf(late.body)).toMatchObject({
      code: ErrorCode.ROW_VERSION_CONFLICT,
      details: {
        row: {
          id: seen.id,
          version: winner.version,
          status: RowStatus.OfficeChecked,
          shelf_price: 9_100,
        },
      },
    });
    await post(second, `${ROWS}/${seen.id}/return`, {
      version: seen.version,
      reason: 'price',
    }).expect(HttpStatus.CONFLICT);
    expect((await rowAt(9_100)).version).toBe(winner.version);
  });

  it('whoever reviewed rows sees approval blocked by four eyes and is refused; the approver is not', async () => {
    const milk = await rowAt(14_500);
    const returned = ReviewRowStateSchema.parse(
      (
        await post(superadmin, `${ROWS}/${milk.id}/return`, {
          version: milk.version,
          reason: 'price',
        }).expect(HttpStatus.OK)
      ).body,
    );
    await post(superadmin, `${ROWS}/${milk.id}/accept`, {
      version: returned.version,
    }).expect(HttpStatus.OK);
    const { version } = await storeFor(first);
    await post(first, `${REVIEW}/${taskId}/send-to-approval`, {
      version,
    }).expect(HttpStatus.NO_CONTENT);

    const own = await storeFor(superadmin);
    expect(own.approve_block).toBe(ApproveBlock.FourEyes);
    const refused = await post(superadmin, `${REVIEW}/${taskId}/approve`, {
      version: own.version,
    }).expect(HttpStatus.FORBIDDEN);
    expect(errorOf(refused.body)).toMatchObject({
      code: ErrorCode.FORBIDDEN,
      details: { reason: ApproveBlock.FourEyes },
    });

    const other = await storeFor(approver);
    expect(other.approve_block).toBeNull();
    await post(approver, `${REVIEW}/${taskId}/approve`, {
      version: other.version,
    }).expect(HttpStatus.NO_CONTENT);
  });
});

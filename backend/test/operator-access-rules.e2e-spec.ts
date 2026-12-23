import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { MS_PER_SECOND } from '../src/common/time/clock';
import {
  OperatorPageSchema,
  OperatorWithInvitationSchema,
} from '../src/modules/operators/dto/operator.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import {
  APP_PATH,
  BOT_PATH,
  clients,
  errorOf,
  OPERATORS_PATH,
} from './utils/operator-access';

const DAY_SECONDS = 86_400;

/** Права, регионы, валидация и защита трёх входов (админка, бот, Mini App). */
describe('Operator access rules (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let c: ReturnType<typeof clients>;
  let superadmin: string;
  let manager: string;
  let samarkandOperator: string;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    c = clients(ctx.app);
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
    const created = await c.admin
      .post(OPERATORS_PATH, superadmin, {
        full_name: 'Шахзод Рахимов',
        phone: '93 777 66 55',
        region_ids: [ctx.fixtures.regions.samarkand],
      })
      .expect(HttpStatus.CREATED);
    samarkandOperator = OperatorWithInvitationSchema.parse(created.body)
      .operator.id;
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('keeps managers inside their regions', async () => {
    const foreign = await c.admin.get(
      `${OPERATORS_PATH}/${samarkandOperator}`,
      manager,
    );
    expect(foreign.status).toBe(HttpStatus.FORBIDDEN);
    expect(errorOf(foreign.body).details).toMatchObject({
      reason: 'region_not_allowed',
    });

    const create = await c.admin.post(OPERATORS_PATH, manager, {
      full_name: 'Чужой',
      phone: '+998901110000',
      region_ids: [ctx.fixtures.regions.samarkand],
    });
    expect(create.status).toBe(HttpStatus.FORBIDDEN);

    const revoke = await c.admin.post(
      `${OPERATORS_PATH}/${samarkandOperator}/revoke`,
      manager,
    );
    expect(revoke.status).toBe(HttpStatus.FORBIDDEN);

    const list = OperatorPageSchema.parse(
      (await c.admin.get(OPERATORS_PATH, manager)).body,
    );
    expect(list.items.map((item) => item.id)).not.toContain(samarkandOperator);
    const all = OperatorPageSchema.parse(
      (
        await c.admin.get(
          `${OPERATORS_PATH}?status=invited,active&q=777 66`,
          superadmin,
        )
      ).body,
    );
    expect(all.items.map((item) => item.id)).toEqual([samarkandOperator]);
  });

  it('requires operators permissions: the approver has none', async () => {
    const approver = await loginAs(ctx.app, LOGINS.approver);
    const response = await c.admin.get(OPERATORS_PATH, approver);
    expect(response.status).toBe(HttpStatus.FORBIDDEN);
    expect(errorOf(response.body).details).toMatchObject({
      reason: 'missing_permission',
    });
  });

  it('validates the phone and rejects duplicates', async () => {
    const invalid = await c.admin.post(OPERATORS_PATH, superadmin, {
      full_name: 'Нет номера',
      phone: 'not a phone',
      region_ids: [ctx.fixtures.regions.tashkent],
    });
    expect(invalid.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);

    const duplicate = await c.admin.post(OPERATORS_PATH, superadmin, {
      full_name: 'Двойник',
      phone: '+998 93 777-66-55',
      region_ids: [ctx.fixtures.regions.tashkent],
    });
    expect(duplicate.status).toBe(HttpStatus.CONFLICT);
    expect(errorOf(duplicate.body)).toMatchObject({
      code: ErrorCode.OPERATOR_PHONE_TAKEN,
      details: { field: 'phone' },
    });

    const badStatus = await c.admin.get(
      `${OPERATORS_PATH}?status=invited,ghost`,
      superadmin,
    );
    expect(badStatus.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('refuses state transitions that make no sense', async () => {
    const restore = await c.admin.post(
      `${OPERATORS_PATH}/${samarkandOperator}/restore`,
      superadmin,
    );
    expect(restore.status).toBe(HttpStatus.CONFLICT);
    expect(errorOf(restore.body)).toMatchObject({
      code: ErrorCode.OPERATOR_STATE_CONFLICT,
      details: { status: 'invited', allowed: ['disabled'] },
    });

    const revokeLink = await c.admin
      .post(
        `${OPERATORS_PATH}/${samarkandOperator}/invitation/revoke`,
        superadmin,
      )
      .expect(HttpStatus.OK);
    expect(revokeLink.body).toMatchObject({ access: 'no_invitation' });
  });

  it('closes the internal bot API without the exact service token', async () => {
    const http = request(ctx.app.getHttpServer());
    const path = `${BOT_PATH}/users/1`;
    expect((await http.get(path)).status).toBe(HttpStatus.UNAUTHORIZED);
    const wrong = await request(ctx.app.getHttpServer())
      .get(path)
      .set(
        HttpHeader.InternalToken,
        'test-internal-token-0123456789abcdef-e2X',
      );
    expect(wrong.status).toBe(HttpStatus.UNAUTHORIZED);
    const admin = await request(ctx.app.getHttpServer())
      .get(path)
      .set(HttpHeader.Cookie, superadmin);
    expect(admin.status).toBe(HttpStatus.UNAUTHORIZED);
  });

  it('answers the bot about strangers without data', async () => {
    expect((await c.bot.get('/users/42')).body).toEqual({
      telegram_id: 42,
      state: 'unknown',
      operator_name: null,
      language: null,
    });
    expect((await c.bot.get('/invitations/no-such-token')).body).toMatchObject({
      status: 'not_found',
      operator_name: null,
    });
    expect(
      (await c.bot.put('/users/42/language', { language: 'uz' })).status,
    ).toBe(HttpStatus.NOT_FOUND);
    expect((await c.bot.get('/invitations/bad%20token')).status).toBe(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
    expect((await c.bot.post('/activate', { token: 'x' })).status).toBe(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  });

  it('rejects bad initData and unregistered Telegram users in the Mini App', async () => {
    const now = ctx.clock.now();
    const tampered = c.initData(777, now).replace('Dilnoza', 'Mallory');
    expect(errorOf((await c.app.login(tampered)).body)).toMatchObject({
      code: ErrorCode.TELEGRAM_INIT_DATA_INVALID,
      details: { reason: 'signature' },
    });

    const old = new Date(now.getTime() - (DAY_SECONDS + 1) * MS_PER_SECOND);
    expect(
      errorOf((await c.app.login(c.initData(777, old))).body).details,
    ).toEqual({
      reason: 'expired',
    });
    expect(errorOf((await c.app.login('hash=1')).body).details).toEqual({
      reason: 'malformed',
    });

    const stranger = await c.app.login(c.initData(777, now));
    expect(stranger.status).toBe(HttpStatus.FORBIDDEN);
    expect(errorOf(stranger.body)).toMatchObject({
      code: ErrorCode.OPERATOR_NOT_REGISTERED,
      details: {},
    });
  });

  it('requires a Bearer session on every /app route except sign-in', async () => {
    const http = request(ctx.app.getHttpServer());
    expect((await http.get(`${APP_PATH}/me`)).status).toBe(
      HttpStatus.UNAUTHORIZED,
    );
    expect((await c.app.get('/me', 'pm_app_forged')).status).toBe(
      HttpStatus.UNAUTHORIZED,
    );
    const withCookie = await request(ctx.app.getHttpServer())
      .get(`${APP_PATH}/me`)
      .set(HttpHeader.Cookie, superadmin);
    expect(withCookie.status).toBe(HttpStatus.UNAUTHORIZED);
  });
});

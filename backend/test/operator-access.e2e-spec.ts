import { HttpStatus } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { AccessEventType, BotOutboxType } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { botOutbox, sessions } from '../src/database/schema';
import { AppSessionSchema } from '../src/modules/app-auth/dto/app-auth.dto';
import {
  BotUserStatusSchema,
  InvitationCheckSchema,
} from '../src/modules/bot-internal/dto/bot-internal.dto';
import {
  OperatorSchema,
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
  clients,
  errorOf,
  OPERATORS_PATH,
  tokenOf,
} from './utils/operator-access';

const PHONE = '+998905551122';
const WRONG_PHONE = '+998935550000';
const TELEGRAM_ID = 555_000_111;

/**
 * Сквозной сценарий BE-1.10…1.14: офис создаёт оператора → бот проверяет ссылку →
 * «номер не совпал» (ссылка гаснет) → перевыпуск → активация → вход в Mini App по подписанному
 * initData → офис отвязывает → Mini App 403, бот `revoked` → восстановление новой ссылкой.
 */
describe('Operator access: invitation → bot → Mini App → revoke (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let manager: string;
  let c: ReturnType<typeof clients>;
  let operatorId: string;
  let token: string;
  let appToken: string;

  const activate = (phone: string) =>
    c.bot.activate({ token, telegram_id: TELEGRAM_ID, phone, language: 'uz' });
  const journalOf = (id: string) => c.admin.journal(id, manager);

  beforeAll(async () => {
    ctx = await createDbTestApp();
    c = clients(ctx.app);
    manager = await loginAs(ctx.app, LOGINS.manager);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('manager creates an invited operator and receives the link once', async () => {
    const response = await c.admin
      .post(OPERATORS_PATH, manager, {
        full_name: 'Дилноза Юсупова',
        phone: '+998 (90) 555-11-22',
        region_ids: [ctx.fixtures.regions.tashkent],
      })
      .expect(HttpStatus.CREATED);
    const created = OperatorWithInvitationSchema.parse(response.body);
    expect(created.operator).toMatchObject({
      phone: PHONE,
      status: 'invited',
      access: 'awaiting_activation',
      telegram_id: null,
    });
    expect(created.invitation.link).toMatch(
      /^https:\/\/t\.me\/korzinka_test_bot\?start=[\w-]{43}$/,
    );
    expect(created.invitation.ttl_hours).toBe(72);
    operatorId = created.operator.id;
    token = tokenOf(created.invitation.link);

    const card = await c.admin.get(`${OPERATORS_PATH}/${operatorId}`, manager);
    expect(JSON.stringify(card.body)).not.toContain(token);
  });

  it('bot sees a valid link', async () => {
    const check = InvitationCheckSchema.parse(
      (await c.bot.get(`/invitations/${token}`).expect(HttpStatus.OK)).body,
    );
    expect(check).toEqual({
      status: 'valid',
      operator_name: 'Дилноза Юсупова',
      ttl_hours: 72,
    });
  });

  it('a wrong phone is a mismatch: logged once, link revoked, retry answers the same', async () => {
    for (let retry = 0; retry < 2; retry++) {
      expect(await activate(WRONG_PHONE)).toEqual({
        status: 'phone_mismatch',
        operator_name: null,
        wave: null,
        language: null,
      });
    }
    const journal = await journalOf(operatorId);
    const mismatches = journal.items.filter(
      (item) => item.event === AccessEventType.PhoneMismatch,
    );
    expect(mismatches).toEqual([
      expect.objectContaining({
        phone: WRONG_PHONE,
        telegram_id: TELEGRAM_ID,
        details: { invitation_revoked: true, telegram_in_use: false },
      }),
    ]);
    const check = await c.bot.get(`/invitations/${token}`);
    expect(check.body).toMatchObject({ status: 'expired' });
  });

  it('manager reissues the link; the old one stays dead', async () => {
    const card = OperatorSchema.parse(
      (await c.admin.get(`${OPERATORS_PATH}/${operatorId}`, manager)).body,
    );
    expect(card.access).toBe('no_invitation');

    const reissued = OperatorWithInvitationSchema.parse(
      (
        await c.admin
          .post(`${OPERATORS_PATH}/${operatorId}/invite`, manager)
          .expect(HttpStatus.OK)
      ).body,
    );
    const old = token;
    token = tokenOf(reissued.invitation.link);
    expect(token).not.toBe(old);
    expect(reissued.operator.access).toBe('awaiting_activation');
    expect((await c.bot.get(`/invitations/${old}`)).body).toMatchObject({
      status: 'expired',
    });
  });

  it('the right phone activates; the retry is idempotent', async () => {
    for (let retry = 0; retry < 2; retry++) {
      expect(await activate('998905551122')).toEqual({
        status: 'activated',
        operator_name: 'Дилноза Юсупова',
        wave: null,
        language: 'uz',
      });
    }
    const status = BotUserStatusSchema.parse(
      (await c.bot.get(`/users/${TELEGRAM_ID}`)).body,
    );
    expect(status).toEqual({
      telegram_id: TELEGRAM_ID,
      state: 'active',
      operator_name: 'Дилноза Юсупова',
      language: 'uz',
    });
    expect((await c.bot.get(`/invitations/${token}`)).body).toMatchObject({
      status: 'used',
    });
  });

  it('operator signs in to the Mini App with signed initData', async () => {
    const response = await c.app
      .login(c.initData(TELEGRAM_ID, ctx.clock.now()))
      .expect(HttpStatus.OK);
    const session = AppSessionSchema.parse(response.body);
    expect(session.token.startsWith('pm_app_')).toBe(true);
    expect(session.operator).toMatchObject({
      id: operatorId,
      full_name: 'Дилноза Юсупова',
      language: 'uz',
      regions: [{ id: ctx.fixtures.regions.tashkent }],
    });
    appToken = session.token;

    await c.app
      .put('/me/language', appToken, { language: 'en' })
      .expect(HttpStatus.NO_CONTENT);
    const me = await c.app.get('/me', appToken).expect(HttpStatus.OK);
    expect(me.body).toMatchObject({ id: operatorId, language: 'en' });
  });

  it('manager revokes: Mini App gets OPERATOR_REVOKED at once, bot sees revoked', async () => {
    const revoked = OperatorSchema.parse(
      (
        await c.admin
          .post(`${OPERATORS_PATH}/${operatorId}/revoke`, manager)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(revoked).toMatchObject({ status: 'disabled', access: 'unlinked' });

    const me = await c.app.get('/me', appToken).expect(HttpStatus.FORBIDDEN);
    expect(errorOf(me.body)).toMatchObject({
      code: ErrorCode.OPERATOR_REVOKED,
      details: { contact: { name: `Test ${LOGINS.manager}`, phone: null } },
    });
    const relogin = await c.app.login(c.initData(TELEGRAM_ID, ctx.clock.now()));
    expect(relogin.status).toBe(HttpStatus.FORBIDDEN);
    expect(errorOf(relogin.body).code).toBe(ErrorCode.OPERATOR_REVOKED);

    const live = await ctx.database.db
      .select()
      .from(sessions)
      .where(and(eq(sessions.userId, operatorId), isNull(sessions.revokedAt)));
    expect(live).toEqual([]);

    expect((await c.bot.get(`/users/${TELEGRAM_ID}`)).body).toMatchObject({
      state: 'revoked',
    });
    expect(await activate(PHONE)).toMatchObject({ status: 'revoked' });

    // Сообщение в бот «доступ закрыт» поставлено в outbox один раз (BOT-6.01).
    const notices = await ctx.database.db
      .select()
      .from(botOutbox)
      .where(eq(botOutbox.type, BotOutboxType.OperatorUnlinked));
    expect(notices).toEqual([
      expect.objectContaining({
        userId: operatorId,
        telegramId: TELEGRAM_ID,
        payload: {},
      }),
    ]);
  });

  it('restore issues a fresh link and unbinds Telegram', async () => {
    const restored = OperatorWithInvitationSchema.parse(
      (
        await c.admin
          .post(`${OPERATORS_PATH}/${operatorId}/restore`, manager)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(restored.operator).toMatchObject({
      status: 'invited',
      access: 'awaiting_activation',
      telegram_id: null,
    });
    expect((await c.bot.get(`/users/${TELEGRAM_ID}`)).body).toMatchObject({
      state: 'unknown',
      operator_name: null,
    });

    const journal = await journalOf(operatorId);
    expect(journal.items.map((item) => item.event).reverse()).toEqual([
      AccessEventType.InviteCreated,
      AccessEventType.PhoneMismatch,
      AccessEventType.InviteReissued,
      AccessEventType.Activated,
      AccessEventType.AccessDisabled,
      AccessEventType.InviteRejected,
      AccessEventType.AccessRestored,
      AccessEventType.InviteCreated,
    ]);
  });
});

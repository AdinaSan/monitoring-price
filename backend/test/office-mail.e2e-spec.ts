import { HttpStatus } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { MarketStatus, NotificationEvent } from '../src/common/enums';
import { auditLog, emailOutbox, tasks } from '../src/database/schema';
import { OperatorWithInvitationSchema } from '../src/modules/operators/dto/operator.dto';
import { EmailSubscriptionsSchema } from '../src/modules/office-mail/dto/email-subscriptions.dto';
import { WaveCollectedNotifier } from '../src/modules/office-mail/triggers/wave-collected.notifier';
import { CollectionTicker } from '../src/modules/queue/collection-ticker.service';
import {
  CURRENT_WAVE_START,
  seedAppRowsFixture,
} from './fixtures/app-rows-fixture';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { clients, OPERATORS_PATH, tokenOf } from './utils/operator-access';

const MANAGER_EMAIL = `${LOGINS.manager}@korzinka.test`;
const SUPER_EMAIL = `${LOGINS.superadmin}@korzinka.test`;
const APPROVER_EMAIL = `${LOGINS.approver}@korzinka.test`;
const SUBSCRIPTIONS = '/api/v1/admin/me/email-subscriptions';
/** Старт волны — полночь по Ташкенту; +10 ч 05 мин = 10:05, после времени сводки. */
const AFTER_DIGEST_TIME_MS = (10 * 60 + 5) * 60_000;
const RETRY_BASE_MS = 60_000;

describe('Office email (BE-4.11, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let manager: string;
  let c: ReturnType<typeof clients>;
  const tick = () => ctx.app.get(CollectionTicker).run();

  const denyLogin = async (
    fullName: string,
    phone: string,
    telegramId: number,
  ) => {
    const created = OperatorWithInvitationSchema.parse(
      (
        await c.admin
          .post(OPERATORS_PATH, manager, {
            full_name: fullName,
            phone,
            region_ids: [ctx.fixtures.regions.tashkent],
          })
          .expect(HttpStatus.CREATED)
      ).body,
    );
    await c.bot.activate({
      token: tokenOf(created.invitation.link),
      telegram_id: telegramId,
      phone: '+998935550000',
      language: 'ru',
    });
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(CURRENT_WAVE_START);
    c = clients(ctx.app);
    manager = await loginAs(ctx.app, LOGINS.manager);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('a phone mismatch emails the manager of the region and the superadmin, not the approver', async () => {
    await denyLogin('Дилноза Юсупова', '+998905551122', 555_000_111);
    const result = await tick();
    expect(result.mail).toEqual({ sent: 2, failed: 0, dead: 0 });
    expect(ctx.mail.to(MANAGER_EMAIL)[0]?.subject).toBe(
      'Отказ во входе: Дилноза Юсупова',
    );
    expect(ctx.mail.to(MANAGER_EMAIL)[0]?.text).toContain('+998935550000');
    expect(ctx.mail.to(SUPER_EMAIL)).toHaveLength(1);
    expect(ctx.mail.to(APPROVER_EMAIL)).toHaveLength(0);
  });

  it('an unsubscribed manager gets no more such emails', async () => {
    const mine = EmailSubscriptionsSchema.parse(
      (await c.admin.get(SUBSCRIPTIONS, manager).expect(HttpStatus.OK)).body,
    );
    expect(mine.items.map((item) => item.event)).toContain(
      NotificationEvent.OperatorLoginDenied,
    );
    await request(ctx.app.getHttpServer())
      .put(SUBSCRIPTIONS)
      .set(HttpHeader.Cookie, manager)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .send({
        items: [
          { event: NotificationEvent.OperatorLoginDenied, is_enabled: false },
        ],
      })
      .expect(HttpStatus.OK);

    const audit = await ctx.database.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.entityId, ctx.fixtures.users.manager));
    expect(JSON.stringify(audit.map((row) => row.diff))).toContain(
      'email_subscriptions',
    );

    await denyLogin('Азиз Каримов', '+998905551133', 555_000_222);
    await tick();
    expect(ctx.mail.to(MANAGER_EMAIL)).toHaveLength(1);
    expect(ctx.mail.to(SUPER_EMAIL)).toHaveLength(2);
  });

  it('SMTP failure is retried later with a growing delay', async () => {
    await denyLogin('Шахзод Рахимов', '+998905551144', 555_000_333);
    ctx.mail.failNext = 1;
    expect((await tick()).mail).toEqual({ sent: 0, failed: 1, dead: 0 });
    const [failed] = await ctx.database.db
      .select()
      .from(emailOutbox)
      .where(eq(emailOutbox.attempts, 1));
    expect(failed?.lastError).toContain('SMTP unavailable');

    expect((await tick()).mail.sent).toBe(0);
    ctx.clock.advance(RETRY_BASE_MS);
    expect((await tick()).mail.sent).toBe(1);
  });

  it('when the region has no open markets left, the office gets «wave collected» once', async () => {
    const fx = await seedAppRowsFixture(ctx);
    const { tashkent } = ctx.fixtures.regions;
    await ctx.database.db
      .update(tasks)
      .set({ status: MarketStatus.Collected })
      .where(
        and(eq(tasks.waveId, fx.task.waveId), eq(tasks.regionId, tashkent)),
      );
    const notifier = ctx.app.get(WaveCollectedNotifier);
    // Менеджер, утверждающий и суперадмин: отписка менеджера касалась только отказа во входе.
    expect(await notifier.check(fx.task.waveId, tashkent)).toBe(3);
    expect(await notifier.check(fx.task.waveId, tashkent)).toBe(0);

    await tick();
    const collected = ctx.mail
      .to(APPROVER_EMAIL)
      .find((message) => message.subject.includes('собрана'));
    expect(collected?.subject).toMatch(
      /^KVI · \d+–\d+ дек: все маркеты собраны — /,
    );
  });

  it('after 10:00 Tashkent the morning digest of markets awaiting review goes out once a day', async () => {
    ctx.clock.set(
      new Date(CURRENT_WAVE_START.getTime() + AFTER_DIGEST_TIME_MS),
    );
    const first = await tick();
    expect(first.reviewDigestQueued).toBe(2);
    const digest = ctx.mail
      .to(SUPER_EMAIL)
      .find((message) => message.subject.startsWith('Ждут проверки'));
    expect(digest?.subject).toMatch(/^Ждут проверки: маркетов \d+, строк \d+$/);
    expect(digest?.text).toContain('http://localhost:5173/review');

    expect((await tick()).reviewDigestQueued).toBe(0);
  });
});

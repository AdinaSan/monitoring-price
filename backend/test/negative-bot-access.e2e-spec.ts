import { HttpStatus } from '@nestjs/common';
import { AccessEventType } from '../src/common/enums';
import { MS_PER_HOUR } from '../src/common/time/clock';
import { ActivationStatus } from '../src/modules/bot-internal/bot-internal.enums';
import { OperatorWithInvitationSchema } from '../src/modules/operators/dto/operator.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { clients, OPERATORS_PATH, tokenOf } from './utils/operator-access';

/** Срок ссылки по умолчанию (`invitation_ttl_hours`, сид) и шаг «чуть позже срока». */
const TTL_HOURS = 72;
const PAST_TTL_MS = (TTL_HOURS + 1) * MS_PER_HOUR;
const FIRST_TELEGRAM_ID = 555_100_001;
const SECOND_TELEGRAM_ID = 555_100_002;

/**
 * ТЗ §11, бот: ссылка устарела (72 ч) или уже использована — сообщение без входа, Telegram
 * не привязывается; бот показывает подсказку «попросите новую ссылку у офиса» по статусу ответа.
 */
describe('Negative scenarios: bot invitation links (§11, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let manager: string;
  let c: ReturnType<typeof clients>;

  const invite = async (fullName: string, phone: string) => {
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
    return {
      operatorId: created.operator.id,
      token: tokenOf(created.invitation.link),
    };
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    c = clients(ctx.app);
    manager = await loginAs(ctx.app, LOGINS.manager);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('a link older than 72 h is expired: no sign-in, the rejection is logged', async () => {
    const { operatorId, token } = await invite(
      'Мадина Каримова',
      '+998905552201',
    );
    ctx.clock.advance(PAST_TTL_MS);

    manager = await loginAs(ctx.app, LOGINS.manager);

    // Имя из приглашения и срок нужны боту для текста «ссылка истекла (72 ч), попросите новую».
    expect((await c.bot.get(`/invitations/${token}`)).body).toEqual({
      status: 'expired',
      operator_name: 'Мадина Каримова',
      ttl_hours: TTL_HOURS,
    });
    expect(
      await c.bot.activate({
        token,
        telegram_id: FIRST_TELEGRAM_ID,
        phone: '+998905552201',
        language: 'ru',
      }),
    ).toEqual({
      status: ActivationStatus.InvitationExpired,
      operator_name: null,
      wave: null,
      language: null,
    });
    expect((await c.bot.get(`/users/${FIRST_TELEGRAM_ID}`)).body).toMatchObject(
      { state: 'unknown', operator_name: null },
    );

    const journal = await c.admin.journal(operatorId, manager);
    expect(journal.items[0]).toMatchObject({
      event: AccessEventType.InviteRejected,
      details: { reason: 'expired' },
    });
  });

  it('a used link opened from another Telegram account is refused as used', async () => {
    const { token } = await invite('Бобур Алиев', '+998905552202');
    const first = await c.bot.activate({
      token,
      telegram_id: FIRST_TELEGRAM_ID,
      phone: '+998905552202',
      language: 'ru',
    });
    expect(first.status).toBe(ActivationStatus.Activated);

    expect((await c.bot.get(`/invitations/${token}`)).body).toMatchObject({
      status: 'used',
    });
    expect(
      await c.bot.activate({
        token,
        telegram_id: SECOND_TELEGRAM_ID,
        phone: '+998905552202',
        language: 'ru',
      }),
    ).toEqual({
      status: ActivationStatus.InvitationUsed,
      operator_name: null,
      wave: null,
      language: null,
    });
    expect(
      (await c.bot.get(`/users/${SECOND_TELEGRAM_ID}`)).body,
    ).toMatchObject({ state: 'unknown' });
  });
});

import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { MS_PER_SECOND } from '../src/common/time/clock';
import { BotStatusSchema } from '../src/modules/bot-status/dto/bot-status.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { requiredEnv } from './utils/operator-access';

const HEARTBEAT = '/api/v1/internal/bot/heartbeat';
const STATUS = '/api/v1/admin/bot/status';
/** Порог по умолчанию (BOT_ONLINE_THRESHOLD_SECONDS), секунд. */
const THRESHOLD_SECONDS = 180;

describe('Bot status (BOT-4.06, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let manager: string;
  const http = () => request(ctx.app.getHttpServer());
  const beat = () =>
    http()
      .post(HEARTBEAT)
      .set(HttpHeader.InternalToken, requiredEnv('INTERNAL_API_TOKEN'));
  const status = async () =>
    BotStatusSchema.parse(
      (
        await http()
          .get(STATUS)
          .set(HttpHeader.Cookie, superadmin)
          .expect(HttpStatus.OK)
      ).body,
    );

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('is offline before the first heartbeat', async () => {
    expect(await status()).toEqual({
      online: false,
      last_seen_at: null,
      threshold_seconds: THRESHOLD_SECONDS,
    });
  });

  it('requires the service token for the heartbeat', async () => {
    await http().post(HEARTBEAT).expect(HttpStatus.UNAUTHORIZED);
  });

  it('becomes online after a heartbeat and offline after the threshold', async () => {
    await beat().expect(HttpStatus.NO_CONTENT);
    const first = await status();
    expect(first.online).toBe(true);
    expect(first.last_seen_at).toBe(ctx.clock.now().toISOString());

    ctx.clock.advance((THRESHOLD_SECONDS + 1) * MS_PER_SECOND);
    expect((await status()).online).toBe(false);

    await beat().expect(HttpStatus.NO_CONTENT);
    const again = await status();
    expect(again.online).toBe(true);
    expect(again.last_seen_at).toBe(ctx.clock.now().toISOString());
  });

  it('is closed to users without settings.manage and to anonymous callers', async () => {
    await http()
      .get(STATUS)
      .set(HttpHeader.Cookie, manager)
      .expect(HttpStatus.FORBIDDEN);
    await http().get(STATUS).expect(HttpStatus.UNAUTHORIZED);
  });
});

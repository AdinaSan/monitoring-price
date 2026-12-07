import { HttpStatus } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { auditLog } from '../src/database/schema';
import { AuditAction, AuditEntity } from '../src/modules/audit/audit.enums';
import {
  RevokeSessionsResponseSchema,
  SessionListResponseSchema,
} from '../src/modules/sessions/dto/sessions.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const SESSIONS_PATH = '/api/v1/admin/me/sessions';
const CHROME_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

describe('Admin sessions (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  const http = () => request(ctx.app.getHttpServer());
  const listAs = async (cookie: string) =>
    SessionListResponseSchema.parse(
      (
        await http()
          .get(SESSIONS_PATH)
          .set(HttpHeader.Cookie, cookie)
          .expect(HttpStatus.OK)
      ).body,
    ).items;

  beforeAll(async () => {
    ctx = await createDbTestApp();
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('lists own live sessions with the current one flagged', async () => {
    const first = await loginAs(ctx.app, LOGINS.manager);
    const second = await loginAs(ctx.app, LOGINS.manager);
    await loginAs(ctx.app, LOGINS.approver);

    const items = await listAs(second);
    expect(items).toHaveLength(2);
    expect(items.filter((item) => item.current)).toHaveLength(1);
    expect((await listAs(first)).find((item) => item.current)?.id).not.toBe(
      items.find((item) => item.current)?.id,
    );
  });

  it('describes the device by User-Agent', async () => {
    const response = await http()
      .post('/api/v1/admin/auth/login')
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .set(HttpHeader.UserAgent, CHROME_MAC)
      .send({ login: LOGINS.superadmin, password: 'Korzinka-test-2026' })
      .expect(HttpStatus.OK);
    const cookie =
      String(response.headers[HttpHeader.SetCookie.toLowerCase()]).split(
        ';',
      )[0] ?? '';

    const [session] = await listAs(cookie);
    expect(session).toMatchObject({
      browser: 'Chrome',
      os: 'macOS',
      current: true,
      remember: false,
    });
  });

  it('revokes one own session, but not a session of another user (404)', async () => {
    const mine = await loginAs(ctx.app, LOGINS.approver);
    const other = await loginAs(ctx.app, LOGINS.approver);
    const managerCookie = await loginAs(ctx.app, LOGINS.manager);
    const otherId =
      (await listAs(other)).find((item) => item.current)?.id ?? '';

    await http()
      .delete(`${SESSIONS_PATH}/${otherId}`)
      .set(HttpHeader.Cookie, managerCookie)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .expect(HttpStatus.NOT_FOUND);
    await http()
      .delete(`${SESSIONS_PATH}/${otherId}`)
      .set(HttpHeader.Cookie, mine)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .expect(HttpStatus.NO_CONTENT);
    await http()
      .get(SESSIONS_PATH)
      .set(HttpHeader.Cookie, other)
      .expect(HttpStatus.UNAUTHORIZED);

    const audit = await ctx.database.db
      .select()
      .from(auditLog)
      .where(
        and(
          eq(auditLog.entity, AuditEntity.Sessions),
          eq(auditLog.entityId, otherId),
        ),
      );
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      action: AuditAction.SessionRevoke,
      actorId: ctx.fixtures.users.approver,
    });
  });

  it('revokes all other sessions and keeps the current one', async () => {
    const current = await loginAs(ctx.app, LOGINS.superadmin);
    const stale = await loginAs(ctx.app, LOGINS.superadmin);

    const response = await http()
      .delete(SESSIONS_PATH)
      .set(HttpHeader.Cookie, current)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .expect(HttpStatus.OK);
    expect(
      RevokeSessionsResponseSchema.parse(response.body).revoked_count,
    ).toBeGreaterThanOrEqual(1);
    await http()
      .get(SESSIONS_PATH)
      .set(HttpHeader.Cookie, stale)
      .expect(HttpStatus.UNAUTHORIZED);
    expect(await listAs(current)).toEqual([
      expect.objectContaining({ current: true }),
    ]);
  });

  it('requires the Origin check for cookie-authenticated mutations', async () => {
    const cookie = await loginAs(ctx.app, LOGINS.manager);

    await http()
      .delete(SESSIONS_PATH)
      .set(HttpHeader.Cookie, cookie)
      .set(HttpHeader.Referer, 'https://evil.example/page')
      .expect(HttpStatus.FORBIDDEN);
  });
});

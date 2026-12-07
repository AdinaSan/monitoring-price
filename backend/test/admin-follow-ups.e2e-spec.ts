import { HttpStatus } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { auditLog } from '../src/database/schema';
import { AuditAction, AuditEntity } from '../src/modules/audit/audit.enums';
import { MeSchema } from '../src/modules/auth/dto/me.dto';
import { SessionListResponseSchema } from '../src/modules/sessions/dto/sessions.dto';
import { OfficeUserPageSchema } from '../src/modules/users/dto/user.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const ME = '/api/v1/admin/me';
const USERS = '/api/v1/admin/users';

describe('Admin profile and sessions follow-ups (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let manager: string;
  const http = () => request(ctx.app.getHttpServer());
  const call = (
    method: 'get' | 'patch' | 'delete',
    path: string,
    cookie: string,
    body?: object,
  ) =>
    http()
      [method](path)
      .set(HttpHeader.Cookie, cookie)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .send(body);

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('adds created_at and auth_method to Me', async () => {
    const me = MeSchema.parse(
      (await call('get', ME, manager).expect(HttpStatus.OK)).body,
    );
    expect(me.auth_method).toBe('password');
    expect(new Date(me.created_at).getTime()).not.toBeNaN();
  });

  it('PATCH /admin/me changes the language and writes audit', async () => {
    const updated = MeSchema.parse(
      (
        await call('patch', ME, manager, { language: 'uz' }).expect(
          HttpStatus.OK,
        )
      ).body,
    );
    expect(updated.language).toBe('uz');

    const entries = await ctx.database.db
      .select()
      .from(auditLog)
      .where(
        and(
          eq(auditLog.entityId, ctx.fixtures.users.manager),
          eq(auditLog.action, AuditAction.Update),
        ),
      );
    expect(entries).toHaveLength(1);

    await call('patch', ME, manager, { language: 'uz' }).expect(HttpStatus.OK);
    const again = await ctx.database.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.entity, AuditEntity.Users));
    expect(
      again.filter((row) => row.entityId === ctx.fixtures.users.manager),
    ).toHaveLength(1);

    await call('patch', ME, manager, { language: 'de' }).expect(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  });

  it('returns role_counts that ignore the role filter', async () => {
    const page = OfficeUserPageSchema.parse(
      (
        await call(
          'get',
          `${USERS}?role=manager&page_size=1`,
          superadmin,
        ).expect(HttpStatus.OK)
      ).body,
    );
    expect(page.items).toHaveLength(1);
    expect(page.meta.role_counts).toEqual({
      manager: 2,
      approver: 1,
      super: 1,
    });
    const active = OfficeUserPageSchema.parse(
      (
        await call('get', `${USERS}?status=active`, superadmin).expect(
          HttpStatus.OK,
        )
      ).body,
    );
    expect(active.meta.role_counts).toEqual({
      manager: 1,
      approver: 1,
      super: 1,
    });
  });

  it('lets a superadmin list and revoke another user sessions with audit', async () => {
    const second = await loginAs(ctx.app, LOGINS.manager);
    const path = `${USERS}/${ctx.fixtures.users.manager}/sessions`;
    await call('get', path, manager).expect(HttpStatus.FORBIDDEN);

    const list = SessionListResponseSchema.parse(
      (await call('get', path, superadmin).expect(HttpStatus.OK)).body,
    );
    expect(list.items).toHaveLength(2);
    expect(list.items.every((item) => !item.current)).toBe(true);

    const [target] = list.items;
    await call('delete', `${path}/${target?.id}`, superadmin).expect(
      HttpStatus.NO_CONTENT,
    );
    await call('delete', `${path}/${target?.id}`, superadmin).expect(
      HttpStatus.NOT_FOUND,
    );
    await call(
      'delete',
      `${USERS}/${ctx.fixtures.users.approver}/sessions/${list.items[1]?.id}`,
      superadmin,
    ).expect(HttpStatus.NOT_FOUND);

    const revoked = await call('delete', path, superadmin).expect(
      HttpStatus.OK,
    );
    expect(revoked.body).toEqual({ revoked_count: 1 });
    await call('get', ME, manager).expect(HttpStatus.UNAUTHORIZED);
    await call('get', ME, second).expect(HttpStatus.UNAUTHORIZED);

    const actions = (
      await ctx.database.db
        .select({ action: auditLog.action })
        .from(auditLog)
        .where(eq(auditLog.entity, AuditEntity.Sessions))
    ).map((row) => row.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        AuditAction.SessionRevoke,
        AuditAction.SessionRevokeAll,
      ]),
    );
    await call(
      'get',
      `${USERS}/${ctx.fixtures.users.operator}/sessions`,
      superadmin,
    ).expect(HttpStatus.NOT_FOUND);
  });
});

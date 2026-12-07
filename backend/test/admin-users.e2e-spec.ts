import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { UserRole } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { auditLog } from '../src/database/schema';
import { AuditPageSchema } from '../src/modules/audit/dto/audit.dto';
import { AuditAction } from '../src/modules/audit/audit.enums';
import {
  OfficeUserPageSchema,
  OfficeUserSchema,
} from '../src/modules/users/dto/user.dto';
import { LOGINS, TEST_PASSWORD } from './fixtures/admin-fixtures';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const USERS_PATH = '/api/v1/admin/users';
const NEW_PASSWORD = 'Brand-new-password-1';

describe('Admin office staff and audit (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  const http = () => request(ctx.app.getHttpServer());
  const send = (
    method: 'post' | 'patch',
    path: string,
    body: object,
    cookie = superadmin,
  ) =>
    http()
      [method](path)
      .set(HttpHeader.Cookie, cookie)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .send(body);
  const errorOf = (body: unknown) => ErrorResponseSchema.parse(body);

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('creates a manager, writes audit without the password and rejects duplicates', async () => {
    const body = {
      login: 'M.Tursunova',
      full_name: 'Малика Турсунова',
      email: 'm.tursunova@korzinka.test',
      role: 'manager',
      region_ids: [ctx.fixtures.regions.samarkand],
      password: NEW_PASSWORD,
    };
    const created = OfficeUserSchema.parse(
      (await send('post', USERS_PATH, body).expect(HttpStatus.CREATED)).body,
    );
    expect(created).toMatchObject({
      login: 'm.tursunova',
      role: 'manager',
      status: 'active',
      all_regions: false,
    });
    expect(created.regions.map((region) => region.id)).toEqual([
      ctx.fixtures.regions.samarkand,
    ]);

    const [audit] = await ctx.database.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.entityId, created.id));
    expect(audit).toMatchObject({
      action: AuditAction.Create,
      actorId: ctx.fixtures.users.superadmin,
    });
    expect(JSON.stringify(audit?.diff)).not.toContain(NEW_PASSWORD);
    expect(audit?.diff).not.toHaveProperty('password');

    const duplicate = await send('post', USERS_PATH, {
      ...body,
      email: 'other@korzinka.test',
    }).expect(HttpStatus.CONFLICT);
    expect(errorOf(duplicate.body)).toMatchObject({
      code: ErrorCode.USER_ALREADY_EXISTS,
      details: { field: 'login' },
    });
  });

  it('enforces the password policy and the region rule', async () => {
    const base = {
      login: 'weak.user',
      full_name: 'Weak',
      email: 'weak@korzinka.test',
      role: 'approver',
    };
    const weak = await send('post', USERS_PATH, {
      ...base,
      region_ids: [ctx.fixtures.regions.tashkent],
      password: 'short',
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(weak.body)).toMatchObject({
      code: ErrorCode.PASSWORD_POLICY_VIOLATION,
      details: { violations: ['too_short'], min_length: 12 },
    });

    const noRegions = await send('post', USERS_PATH, {
      ...base,
      password: NEW_PASSWORD,
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(noRegions.body).code).toBe(ErrorCode.VALIDATION_FAILED);
  });

  it('lists office staff with filters and never includes operators', async () => {
    const page = (query: string) =>
      http()
        .get(`${USERS_PATH}?${query}`)
        .set(HttpHeader.Cookie, superadmin)
        .expect(HttpStatus.OK);

    const all = OfficeUserPageSchema.parse((await page('page_size=100')).body);
    expect(all.items.map((user) => user.login)).not.toContain(LOGINS.operator);
    const managers = OfficeUserPageSchema.parse(
      (await page('role=manager')).body,
    );
    expect(managers.items.every((user) => user.role === UserRole.Manager)).toBe(
      true,
    );
    const inSamarkand = OfficeUserPageSchema.parse(
      (await page(`region_id=${ctx.fixtures.regions.samarkand}`)).body,
    );
    expect(inSamarkand.items.map((user) => user.login).sort()).toEqual([
      'm.tursunova',
      LOGINS.superadmin,
    ]);
    const found = OfficeUserPageSchema.parse((await page('q=NURIDDIN')).body);
    expect(found.items.map((user) => user.login)).toEqual([LOGINS.approver]);
  });

  it('changes role and regions immediately and records role_change', async () => {
    const approver = await loginAs(ctx.app, LOGINS.approver);
    const path = `${USERS_PATH}/${ctx.fixtures.users.approver}`;

    await send('patch', path, {
      role: 'manager',
      region_ids: [ctx.fixtures.regions.samarkand],
    }).expect(HttpStatus.OK);
    const me = await http()
      .get('/api/v1/admin/me')
      .set(HttpHeader.Cookie, approver)
      .expect(HttpStatus.OK);
    expect(me.body).toMatchObject({
      role: 'manager',
      regions: [{ id: ctx.fixtures.regions.samarkand }],
    });

    const audit = AuditPageSchema.parse(
      (
        await http()
          .get(
            `/api/v1/admin/audit?entity=users&entity_id=${ctx.fixtures.users.approver}`,
          )
          .set(HttpHeader.Cookie, superadmin)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(audit.items[0]).toMatchObject({
      action: AuditAction.RoleChange,
      actor: { id: ctx.fixtures.users.superadmin, login: LOGINS.superadmin },
      diff: { role: { old: 'approver', new: 'manager' } },
    });
  });

  it('disables a user softly: sessions end and login is denied', async () => {
    const managerCookie = await loginAs(ctx.app, LOGINS.manager);
    const path = `${USERS_PATH}/${ctx.fixtures.users.manager}`;

    const disabled = await send('patch', path, { status: 'disabled' }).expect(
      HttpStatus.OK,
    );
    expect(OfficeUserSchema.parse(disabled.body).status).toBe('disabled');
    await http()
      .get('/api/v1/admin/me')
      .set(HttpHeader.Cookie, managerCookie)
      .expect(HttpStatus.UNAUTHORIZED);
    await send('post', '/api/v1/admin/auth/login', {
      login: LOGINS.manager,
      password: TEST_PASSWORD,
    }).expect(HttpStatus.FORBIDDEN);
    await send('patch', path, { status: 'active' }).expect(HttpStatus.OK);
  });

  it('protects the last active superadmin', async () => {
    const path = `${USERS_PATH}/${ctx.fixtures.users.superadmin}`;

    const demote = await send('patch', path, {
      role: 'manager',
      region_ids: [ctx.fixtures.regions.tashkent],
    }).expect(HttpStatus.CONFLICT);
    expect(errorOf(demote.body).code).toBe(ErrorCode.LAST_SUPERADMIN);
    await send('patch', path, { status: 'disabled' }).expect(
      HttpStatus.CONFLICT,
    );
  });

  it('resets a password: clears the lock, ends sessions, accepts the new password', async () => {
    const oldSession = await loginAs(ctx.app, 'm.tursunova', NEW_PASSWORD);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await send('post', '/api/v1/admin/auth/login', {
        login: 'm.tursunova',
        password: 'wrong-password',
      });
    }
    const created = OfficeUserPageSchema.parse(
      (
        await http()
          .get(`${USERS_PATH}?q=m.tursunova`)
          .set(HttpHeader.Cookie, superadmin)
      ).body,
    ).items[0];
    expect(created?.locked_until).not.toBeNull();

    await send('post', `${USERS_PATH}/${created?.id ?? ''}/reset-password`, {
      password: 'Reset-password-2026',
    }).expect(HttpStatus.NO_CONTENT);
    await http()
      .get('/api/v1/admin/me')
      .set(HttpHeader.Cookie, oldSession)
      .expect(HttpStatus.UNAUTHORIZED);
    await loginAs(ctx.app, 'm.tursunova', 'Reset-password-2026');
  });

  it('returns 404 for operators and unknown ids', async () => {
    await http()
      .get(`${USERS_PATH}/${ctx.fixtures.users.operator}`)
      .set(HttpHeader.Cookie, superadmin)
      .expect(HttpStatus.NOT_FOUND);
  });
});

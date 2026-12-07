import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { z } from 'zod';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { LoginFailureReason } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { MS_PER_MINUTE } from '../src/common/time/clock';
import { loginAttempts } from '../src/database/schema';
import { MeSchema } from '../src/modules/auth/dto/me.dto';
import { LOGINS, TEST_PASSWORD } from './fixtures/admin-fixtures';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
  sessionCookieOf,
} from './utils/create-db-test-app';

const LOGIN_PATH = '/api/v1/admin/auth/login';
const LOGOUT_PATH = '/api/v1/admin/auth/logout';
const ME_PATH = '/api/v1/admin/me';
const LOCKOUT_MS = 15 * MS_PER_MINUTE;
const MAX_ATTEMPTS = 5;
const E2E_USER_AGENT = 'jest-e2e';
const InvalidCredentialsDetailsSchema = z.object({ attempts_left: z.int() });

describe('Admin auth (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  const http = () => request(ctx.app.getHttpServer());
  const login = (body: object) =>
    http()
      .post(LOGIN_PATH)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .set(HttpHeader.UserAgent, E2E_USER_AGENT)
      .send(body);
  const errorOf = (body: unknown) => ErrorResponseSchema.parse(body);
  const attemptsLeftOf = (body: unknown) =>
    InvalidCredentialsDetailsSchema.parse(errorOf(body).details).attempts_left;

  beforeAll(async () => {
    ctx = await createDbTestApp();
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('logs in, sets an HttpOnly session cookie and returns Me', async () => {
    const response = await login({
      login: 'D.Yusupova ',
      password: TEST_PASSWORD,
    }).expect(HttpStatus.OK);

    const setCookie = String(
      response.headers[HttpHeader.SetCookie.toLowerCase()],
    );
    expect(setCookie).toMatch(/^pm_admin_session=[\w-]{43};/);
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Path=/');
    expect(setCookie).not.toContain('Expires');
    const me = MeSchema.parse(response.body);
    expect(me).toMatchObject({
      login: LOGINS.manager,
      role: 'manager',
      all_regions: false,
    });
    expect(me.regions.map((region) => region.id)).toEqual([
      ctx.fixtures.regions.tashkent,
    ]);
    expect(me.permissions).toContain('review.edit');
    expect(me.permissions).not.toContain('users.manage');
  });

  it('issues a persistent cookie with "remember me"', async () => {
    const response = await login({
      login: LOGINS.manager,
      password: TEST_PASSWORD,
      remember: true,
    }).expect(HttpStatus.OK);

    expect(
      String(response.headers[HttpHeader.SetCookie.toLowerCase()]),
    ).toContain('Expires=');
  });

  it('answers /me with 401 without a cookie and with Me with it; logout ends the session', async () => {
    const noCookie = await http().get(ME_PATH).expect(HttpStatus.UNAUTHORIZED);
    expect(errorOf(noCookie.body).code).toBe(ErrorCode.UNAUTHORIZED);

    const cookie = await loginAs(ctx.app, LOGINS.superadmin);
    const me = await http()
      .get(ME_PATH)
      .set(HttpHeader.Cookie, cookie)
      .expect(HttpStatus.OK);
    expect(MeSchema.parse(me.body)).toMatchObject({
      role: 'super',
      all_regions: true,
    });
    expect(MeSchema.parse(me.body).regions).toHaveLength(2);

    const logout = await http()
      .post(LOGOUT_PATH)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .set(HttpHeader.Cookie, cookie)
      .expect(HttpStatus.NO_CONTENT);
    expect(
      String(logout.headers[HttpHeader.SetCookie.toLowerCase()]),
    ).toContain('pm_admin_session=;');
    await http()
      .get(ME_PATH)
      .set(HttpHeader.Cookie, cookie)
      .expect(HttpStatus.UNAUTHORIZED);
    await http().post(LOGOUT_PATH).expect(HttpStatus.NO_CONTENT);
  });

  it('expires an idle session with SESSION_EXPIRED and clears the cookie', async () => {
    const cookie = await loginAs(ctx.app, LOGINS.approver);
    ctx.clock.advance(12 * 60 * MS_PER_MINUTE);

    const response = await http()
      .get(ME_PATH)
      .set(HttpHeader.Cookie, cookie)
      .expect(HttpStatus.UNAUTHORIZED);
    expect(errorOf(response.body).code).toBe(ErrorCode.SESSION_EXPIRED);
    expect(
      sessionCookieOf(response.headers[HttpHeader.SetCookie.toLowerCase()]),
    ).toBe('pm_admin_session=');
  });

  it('counts down attempts_left and locks after 5 failures with Retry-After', async () => {
    const left: number[] = [];
    for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt += 1) {
      const response = await login({
        login: LOGINS.approver,
        password: 'wrong-password',
      }).expect(HttpStatus.UNAUTHORIZED);
      const error = errorOf(response.body);
      expect(error.code).toBe(ErrorCode.AUTH_INVALID_CREDENTIALS);
      left.push(attemptsLeftOf(response.body));
    }
    expect(left).toEqual([4, 3, 2, 1]);

    const locked = await login({
      login: LOGINS.approver,
      password: 'wrong-password',
    }).expect(HttpStatus.TOO_MANY_REQUESTS);
    expect(errorOf(locked.body)).toMatchObject({
      code: ErrorCode.AUTH_LOCKED,
      details: { retry_after_seconds: LOCKOUT_MS / 1000 },
    });
    expect(locked.headers['retry-after']).toBe(String(LOCKOUT_MS / 1000));

    // Во время блокировки даже верный пароль не принимается.
    await login({ login: LOGINS.approver, password: TEST_PASSWORD }).expect(
      HttpStatus.TOO_MANY_REQUESTS,
    );

    ctx.clock.advance(LOCKOUT_MS);
    await login({ login: LOGINS.approver, password: TEST_PASSWORD }).expect(
      HttpStatus.OK,
    );
  });

  it('treats unknown logins exactly like known ones and logs them without a user id', async () => {
    const unknown = 'nobody.here';
    const left: number[] = [];
    for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt += 1) {
      const response = await login({
        login: unknown,
        password: 'whatever-pass',
      }).expect(HttpStatus.UNAUTHORIZED);
      left.push(attemptsLeftOf(response.body));
    }
    expect(left).toEqual([4, 3, 2, 1]);
    await login({ login: unknown, password: 'whatever-pass' }).expect(
      HttpStatus.TOO_MANY_REQUESTS,
    );

    const rows = await ctx.database.db
      .select()
      .from(loginAttempts)
      .where(eq(loginAttempts.login, unknown));
    expect(rows).toHaveLength(MAX_ATTEMPTS);
    expect(rows.every((row) => row.userId === null && !row.success)).toBe(true);
    expect(
      rows.every(
        (row) => row.failureReason === LoginFailureReason.InvalidCredentials,
      ),
    ).toBe(true);
    expect(rows[0]?.userAgent).toBe(E2E_USER_AGENT);
    expect(rows[0]?.ip).not.toBeNull();
  });

  it('denies a disabled account with the superadmin contact, only after the right password', async () => {
    const wrong = await login({
      login: LOGINS.disabled,
      password: 'wrong-password',
    }).expect(HttpStatus.UNAUTHORIZED);
    expect(errorOf(wrong.body).code).toBe(ErrorCode.AUTH_INVALID_CREDENTIALS);

    const response = await login({
      login: LOGINS.disabled,
      password: TEST_PASSWORD,
    }).expect(HttpStatus.FORBIDDEN);
    expect(errorOf(response.body)).toEqual(
      expect.objectContaining({
        code: ErrorCode.AUTH_ACCESS_DENIED,
        details: {
          reason: 'disabled',
          contact: {
            name: `Test ${LOGINS.superadmin}`,
            email: `${LOGINS.superadmin}@korzinka.test`,
            phone: null,
          },
        },
      }),
    );
  });

  it('denies a user without an office role with reason no_role', async () => {
    const response = await login({
      login: LOGINS.operator,
      password: TEST_PASSWORD,
    }).expect(HttpStatus.FORBIDDEN);

    expect(errorOf(response.body).details).toMatchObject({ reason: 'no_role' });
  });

  it('rejects mutating requests from a foreign Origin (CSRF) and validates the body', async () => {
    const csrf = await http()
      .post(LOGIN_PATH)
      .set(HttpHeader.Origin, 'https://evil.example')
      .send({ login: LOGINS.manager, password: TEST_PASSWORD })
      .expect(HttpStatus.FORBIDDEN);
    expect(errorOf(csrf.body).code).toBe(ErrorCode.ORIGIN_NOT_ALLOWED);

    const invalid = await login({ login: 'ab', password: '' }).expect(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
    expect(errorOf(invalid.body).code).toBe(ErrorCode.VALIDATION_FAILED);
  });
});

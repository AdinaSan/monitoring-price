import { HttpStatus } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { SystemParameterKey } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { auditLog } from '../src/database/schema';
import { AuditAction, AuditEntity } from '../src/modules/audit/audit.enums';
import {
  ParameterListSchema,
  ParameterSchema,
} from '../src/modules/parameters/dto/parameter.dto';
import { ParametersService } from '../src/modules/parameters/parameters.service';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const PATH = '/api/v1/admin/params';

describe('Admin system parameters (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let manager: string;
  const http = () => request(ctx.app.getHttpServer());
  const patch = (key: string, value: unknown, cookie = superadmin) =>
    http()
      .patch(`${PATH}/${key}`)
      .set(HttpHeader.Cookie, cookie)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .send({ value });
  const reasonOf = (body: unknown) => {
    const error = ErrorResponseSchema.parse(body);
    expect(error.code).toBe(ErrorCode.PARAMETER_VALUE_INVALID);
    return error.details && 'reason' in error.details
      ? error.details.reason
      : null;
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('forbids a manager', async () => {
    await http()
      .get(PATH)
      .set(HttpHeader.Cookie, manager)
      .expect(HttpStatus.FORBIDDEN);
    await patch(SystemParameterKey.LockTimeoutMinutes, 60, manager).expect(
      HttpStatus.FORBIDDEN,
    );
  });

  it('lists every parameter with metadata and defaults', async () => {
    const { items } = ParameterListSchema.parse(
      (
        await http()
          .get(PATH)
          .set(HttpHeader.Cookie, superadmin)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(items.map((item) => item.key).sort()).toEqual(
      Object.values(SystemParameterKey).sort(),
    );
    const lock = items.find(
      (item) => item.key === SystemParameterKey.LockTimeoutMinutes,
    );
    expect(lock).toMatchObject({
      value: 180,
      default_value: 180,
      is_default: true,
      unit: 'minutes',
      min: 5,
      value_type: 'integer',
      updated_by: null,
    });
    expect(lock?.label.uz).not.toBe('');
  });

  it('validates type, range, format and relations', async () => {
    const cases: [string, unknown, string][] = [
      [SystemParameterKey.LockTimeoutMinutes, 1, 'below_min'],
      [SystemParameterKey.LockTimeoutMinutes, 99_999, 'above_max'],
      [SystemParameterKey.LockTimeoutMinutes, 60.5, 'type_mismatch'],
      [SystemParameterKey.FreeStoreChoiceEnabled, 'yes', 'type_mismatch'],
      [SystemParameterKey.ThanksDigestTime, '25:00', 'invalid_format'],
      [
        SystemParameterKey.SuperadminContactEmail,
        'not-an-email',
        'invalid_format',
      ],
      [SystemParameterKey.LockReminderMinutes, 180, 'relation'],
      [SystemParameterKey.LockTimeoutMinutes, 10, 'relation'],
    ];
    for (const [key, value, reason] of cases) {
      const response = await patch(key, value).expect(
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
      expect(reasonOf(response.body)).toBe(reason);
    }
    await patch('no_such_key', 1).expect(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('changes a value, audits it and refreshes the ParametersService cache', async () => {
    const parameters = ctx.app.get(ParametersService);
    await expect(
      parameters.getInteger(SystemParameterKey.LockTimeoutMinutes),
    ).resolves.toBe(180);

    const updated = ParameterSchema.parse(
      (
        await patch(SystemParameterKey.LockTimeoutMinutes, 120).expect(
          HttpStatus.OK,
        )
      ).body,
    );
    expect(updated).toMatchObject({
      value: 120,
      default_value: 180,
      is_default: false,
    });
    expect(updated.updated_by?.id).toBe(ctx.fixtures.users.superadmin);
    await expect(
      parameters.getInteger(SystemParameterKey.LockTimeoutMinutes),
    ).resolves.toBe(120);

    const [entry] = await ctx.database.db
      .select()
      .from(auditLog)
      .where(
        and(
          eq(auditLog.entity, AuditEntity.SystemParameters),
          eq(auditLog.action, AuditAction.Update),
        ),
      );
    expect(entry?.diff).toEqual({
      key: SystemParameterKey.LockTimeoutMinutes,
      value: { old: 180, new: 120 },
    });

    await patch(SystemParameterKey.LockTimeoutMinutes, 120).expect(
      HttpStatus.OK,
    );
    const rows = await ctx.database.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.entity, AuditEntity.SystemParameters));
    expect(rows).toHaveLength(1);

    await patch(SystemParameterKey.FreeStoreChoiceEnabled, true).expect(
      HttpStatus.OK,
    );
    await expect(
      parameters.getBoolean(SystemParameterKey.FreeStoreChoiceEnabled),
    ).resolves.toBe(true);
  });
});

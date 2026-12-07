import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { UserRole } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { RolesMatrixResponseSchema } from '../src/modules/access/dto/roles-matrix.dto';
import { RegionListResponseSchema } from '../src/modules/regions/dto/region.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

describe('Admin RBAC and region scoping (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let manager: string;
  let superadmin: string;
  const get = (path: string, cookie: string) =>
    request(ctx.app.getHttpServer())
      .get(`/api/v1/admin/${path}`)
      .set(HttpHeader.Cookie, cookie);

  beforeAll(async () => {
    ctx = await createDbTestApp();
    manager = await loginAs(ctx.app, LOGINS.manager);
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it.each(['users', 'audit', 'roles/matrix'])(
    'forbids a manager to open /admin/%s',
    async (path) => {
      const response = await get(path, manager).expect(HttpStatus.FORBIDDEN);

      expect(ErrorResponseSchema.parse(response.body)).toMatchObject({
        code: ErrorCode.FORBIDDEN,
        details: { reason: 'missing_permission', required: ['users.manage'] },
      });
    },
  );

  it('shows a manager only assigned regions and rejects a foreign one with 403', async () => {
    const list = RegionListResponseSchema.parse(
      (await get('regions', manager).expect(HttpStatus.OK)).body,
    );
    expect(list.items.map((region) => region.id)).toEqual([
      ctx.fixtures.regions.tashkent,
    ]);

    await get(`regions/${ctx.fixtures.regions.tashkent}`, manager).expect(
      HttpStatus.OK,
    );
    const foreign = await get(
      `regions/${ctx.fixtures.regions.samarkand}`,
      manager,
    ).expect(HttpStatus.FORBIDDEN);
    expect(ErrorResponseSchema.parse(foreign.body).details).toMatchObject({
      reason: 'region_not_allowed',
    });
  });

  it('shows the superadmin every region', async () => {
    const list = RegionListResponseSchema.parse(
      (await get('regions', superadmin).expect(HttpStatus.OK)).body,
    );

    expect(list.items).toHaveLength(2);
    await get(`regions/${ctx.fixtures.regions.samarkand}`, superadmin).expect(
      HttpStatus.OK,
    );
  });

  it('serves the permissions matrix to the superadmin', async () => {
    const matrix = RolesMatrixResponseSchema.parse(
      (await get('roles/matrix', superadmin).expect(HttpStatus.OK)).body,
    );

    expect(matrix.roles.map((role) => role.role)).toEqual([
      'manager',
      'approver',
      'super',
    ]);
    expect(
      matrix.roles.find((role) => role.role === UserRole.Super)?.permissions,
    ).toEqual(matrix.permissions);
  });
});

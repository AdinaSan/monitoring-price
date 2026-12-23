import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import request, { type Test } from 'supertest';
import { z } from 'zod';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { UserRole } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { permissionsOf } from '../src/modules/access/permission-matrix';
import { Permission } from '../src/modules/access/permission.enum';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { errorOf } from './utils/operator-access';

const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;
type Method = (typeof METHODS)[number];

const OperationSchema = z.object({
  'x-required-permissions': z.array(z.enum(Permission)).optional(),
});
const DocumentSchema = z.object({
  paths: z.record(
    z.string(),
    z.partialRecord(z.enum(METHODS), OperationSchema),
  ),
});

/** Открыты без сессии: вход, выход, живость сервиса, ссылки на фото из выгрузки, вход Mini App. */
const PUBLIC = new Set([
  'post /api/v1/admin/auth/login',
  'post /api/v1/admin/auth/logout',
  'post /api/v1/app/auth/telegram',
  'get /api/v1/health',
  'get /api/v1/health/ready',
  'get /api/v1/public/export-photos/{token}',
  'get /api/v1/files/photos/{id}/{variant}',
]);
const ANY_ID = '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b';

interface Endpoint {
  method: Method;
  path: string;
  name: string;
  permissions: readonly Permission[];
}

function endpoints(): Endpoint[] {
  const document = DocumentSchema.parse(
    JSON.parse(readFileSync(join(__dirname, '../openapi.json'), 'utf8')),
  );
  return Object.entries(document.paths).flatMap(([template, operations]) =>
    METHODS.flatMap((method) => {
      const operation = operations[method];
      return operation === undefined
        ? []
        : [
            {
              method,
              name: `${method} ${template}`,
              path: template.replace(/\{\w+\}/g, ANY_ID),
              permissions: operation['x-required-permissions'] ?? [],
            },
          ];
    }),
  );
}

/**
 * Каждый эндпоинт OpenAPI: без входа — 401, без нужного права — 403. Новый эндпоинт попадает
 * в проверку сам; забытая защита роняет тест.
 */
describe('Access matrix: every endpoint × every role (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  const all = endpoints();
  const closed = all.filter((endpoint) => !PUBLIC.has(endpoint.name));

  const call = ({ method, path }: Endpoint, cookie?: string): Test => {
    const test = request(ctx.app.getHttpServer())
      [method](path)
      .set(HttpHeader.Origin, ADMIN_ORIGIN);
    return cookie === undefined ? test : test.set(HttpHeader.Cookie, cookie);
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('covers the whole API', () => {
    expect(all.length).toBeGreaterThan(200);
  });

  it(
    'without a session every closed endpoint answers 401',
    async () => {
      const open: string[] = [];
      for (const endpoint of closed) {
        const { status } = await call(endpoint);
        if (status !== 401) open.push(`${endpoint.name} → ${String(status)}`);
      }
      expect(open).toEqual([]);
    },
    DB_TEST_TIMEOUT_MS,
  );

  it.each([UserRole.Manager, UserRole.Approver] as const)(
    '%s gets 403 on everything outside the role permissions',
    async (role) => {
      const cookie = await loginAs(ctx.app, LOGINS[role]);
      const granted = permissionsOf(role);
      const denied = all.filter((endpoint) =>
        endpoint.permissions.some((permission) => !granted.has(permission)),
      );
      expect(denied.length).toBeGreaterThan(50);
      const leaks: string[] = [];
      for (const endpoint of denied) {
        const response = await call(endpoint, cookie);
        const refused =
          response.status === 403 &&
          errorOf(response.body).code === ErrorCode.FORBIDDEN;
        if (!refused) {
          leaks.push(`${endpoint.name} → ${String(response.status)}`);
        }
      }
      expect(leaks).toEqual([]);
    },
    DB_TEST_TIMEOUT_MS,
  );

  it(
    'an office session opens neither the operator API nor the bot API',
    async () => {
      const cookie = await loginAs(ctx.app, LOGINS.superadmin);
      const foreign = closed.filter(
        ({ path }) => path.includes('/app/') || path.includes('/internal/'),
      );
      const leaks: string[] = [];
      for (const endpoint of foreign) {
        const { status } = await call(endpoint, cookie);
        if (status !== 401) leaks.push(`${endpoint.name} → ${String(status)}`);
      }
      expect(leaks).toEqual([]);
    },
    DB_TEST_TIMEOUT_MS,
  );
});

import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { Logger } from 'nestjs-pino';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap/configure-app';
import { HttpHeader } from '../../src/common/constants/http-headers.constants';
import { FakeClock } from '../../src/common/testing/fake-clock';
import { Clock } from '../../src/common/time/clock';
import { AppConfigService } from '../../src/config/app-config.service';
import { DRIZZLE } from '../../src/database/database.constants';
import {
  createMigratedTestDatabase,
  type MigratedTestDatabase,
} from '../../src/database/testing/pglite-database';
import { REDIS_CLIENT } from '../../src/redis/redis.constants';
import {
  type AdminFixtures,
  seedAdminFixtures,
  TEST_PASSWORD,
} from '../fixtures/admin-fixtures';
import { MailTransport } from '../../src/modules/office-mail/transport/mail-transport';
import { CapturingMailTransport } from './capturing-mail-transport';
import { fakeRedis } from './fake-redis';

/** Разрешённый адрес админки (CORS_ORIGINS в test/setup-env.ts). */
export const ADMIN_ORIGIN = 'https://admin.korzinka.test';

/** PGlite с миграциями тянется дольше стандартных 5 секунд Jest. */
export const DB_TEST_TIMEOUT_MS = 60_000;

export interface DbTestApp {
  app: NestExpressApplication;
  database: MigratedTestDatabase;
  fixtures: AdminFixtures;
  clock: FakeClock;
  /** Письма, «отправленные» по SMTP. */
  mail: CapturingMailTransport;
  close(): Promise<void>;
}

/**
 * Приложение целиком на PostgreSQL в памяти (PGlite) с тестовыми сотрудниками и управляемыми часами.
 * `prepared` — заранее созданная БД (профилирование подключает журнал SQL, test/perf).
 */
export async function createDbTestApp(
  prepared?: MigratedTestDatabase,
): Promise<DbTestApp> {
  const database = prepared ?? (await createMigratedTestDatabase());
  const fixtures = await seedAdminFixtures(database.db);
  const clock = new FakeClock(new Date());
  const mail = new CapturingMailTransport();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(DRIZZLE)
    .useValue(database.db)
    .overrideProvider(REDIS_CLIENT)
    .useValue(fakeRedis(true))
    .overrideProvider(Clock)
    .useValue(clock)
    .overrideProvider(MailTransport)
    .useValue(mail)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  configureApp(app, app.get(AppConfigService));
  await app.init();
  return {
    app,
    database,
    fixtures,
    clock,
    mail,
    close: async () => {
      await app.close();
      await database.close();
    },
  };
}

/** Вход и cookie сессии (`pm_admin_session=…`) для следующих запросов. */
export async function loginAs(
  app: NestExpressApplication,
  login: string,
  password = TEST_PASSWORD,
): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/admin/auth/login')
    .set(HttpHeader.Origin, ADMIN_ORIGIN)
    .send({ login, password });
  const cookie = sessionCookieOf(
    response.headers[HttpHeader.SetCookie.toLowerCase()],
  );
  if (response.status !== 200 || cookie === undefined) {
    throw new Error(
      `Login as ${login} failed: ${response.status} ${response.text}`,
    );
  }
  return cookie;
}

/** `name=value` из заголовков Set-Cookie. */
export function sessionCookieOf(setCookie: unknown): string | undefined {
  const headers = Array.isArray(setCookie) ? setCookie : [setCookie];
  const header = headers.find(
    (value): value is string =>
      typeof value === 'string' && value.startsWith('pm_admin_session='),
  );
  return header?.split(';')[0];
}

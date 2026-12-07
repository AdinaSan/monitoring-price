import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { Logger } from 'nestjs-pino';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap/configure-app';
import { setupApiDocs } from '../../src/common/swagger/api-docs.setup';
import { createOpenApiDocument } from '../../src/common/swagger/openapi-document';
import { AppConfigService } from '../../src/config/app-config.service';
import { DRIZZLE } from '../../src/database/database.constants';
import { REDIS_CLIENT } from '../../src/redis/redis.constants';
import { ProbeController } from '../fixtures/probe.controller';
import { fakeRedis } from './fake-redis';

export interface DependencyState {
  databaseUp: boolean;
  redisUp: boolean;
}

const DATABASE_DOWN_ERROR = 'connect ECONNREFUSED 127.0.0.1:5432';

/** Подмена Drizzle: используется только `execute` (health). */
function fakeDatabase(up: boolean) {
  return {
    execute: () =>
      up
        ? Promise.resolve({ rows: [] })
        : Promise.reject(new Error(DATABASE_DOWN_ERROR)),
  };
}

/** Приложение как в main.ts, но без сети к БД/Redis и с тестовым контроллером. */
export async function createTestApp(
  state: DependencyState,
): Promise<NestExpressApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: [ProbeController],
  })
    .overrideProvider(DRIZZLE)
    .useValue(fakeDatabase(state.databaseUp))
    .overrideProvider(REDIS_CLIENT)
    .useValue(fakeRedis(state.redisUp))
    .compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>({
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  configureApp(app, app.get(AppConfigService));
  setupApiDocs(app, createOpenApiDocument(app));
  await app.init();
  return app;
}

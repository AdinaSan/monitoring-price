import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { configureApp } from '../bootstrap/configure-app';
import { OPENAPI_EXPORT_FILE } from '../common/constants/api.constants';
import { createOpenApiDocument } from '../common/swagger/openapi-document';
import { AppConfigService } from '../config/app-config.service';
import { LogLevel } from '../config/env.constants';

const JSON_INDENT = 2;

/**
 * `bun run openapi:export` — пишет backend/openapi.json для генерации клиентов фронтендов.
 * Приложение создаётся без `listen()` и без `init()`: к БД и Redis не подключается.
 */
async function exportOpenApi(): Promise<void> {
  process.env.LOG_LEVEL ??= LogLevel.Silent;
  const { AppModule } = await import('../app.module.js');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: false,
  });
  configureApp(app, app.get(AppConfigService));

  const document = createOpenApiDocument(app);
  const target = resolve(OPENAPI_EXPORT_FILE);
  await writeFile(target, `${JSON.stringify(document, null, JSON_INDENT)}\n`);
  await app.close();
  console.info(`OpenAPI document written to ${target}`);
}

exportOpenApi().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

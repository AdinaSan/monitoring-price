import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { configureApp } from './bootstrap/configure-app';
import { initErrorReporting } from './common/monitoring/error-reporting';
import { setupApiDocs } from './common/swagger/api-docs.setup';
import { createOpenApiDocument } from './common/swagger/openapi-document';
import { AppConfigService } from './config/app-config.service';
import { EnvValidationError } from './config/env.validate';
import { loadEnv } from './config/load-env';

async function bootstrap(): Promise<void> {
  // Проверяем env до загрузки модулей: при ошибке — короткое сообщение без стека.
  // AppModule импортируется после проверки (ConfigModule валидирует env при загрузке).
  loadEnv();
  const { AppModule } = await import('./app.module.js');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));

  const config = app.get(AppConfigService);
  initErrorReporting({
    dsn: config.get('SENTRY_DSN'),
    environment: config.get('SENTRY_ENVIRONMENT') ?? config.get('NODE_ENV'),
    release: config.get('SENTRY_RELEASE'),
  });
  configureApp(app, config);
  if (config.get('API_DOCS_ENABLED')) {
    setupApiDocs(app, createOpenApiDocument(app));
  }

  await app.listen(config.get('PORT'), config.get('HOST'));
}

bootstrap().catch((error: unknown) => {
  // Логгер приложения ещё может быть не создан — пишем напрямую в stderr.
  console.error(error instanceof EnvValidationError ? error.message : error);
  process.exitCode = 1;
});

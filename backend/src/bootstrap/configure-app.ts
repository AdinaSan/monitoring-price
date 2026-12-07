import { VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  API_DEFAULT_VERSION,
  API_GLOBAL_PREFIX,
} from '../common/constants/api.constants';
import { HttpHeader } from '../common/constants/http-headers.constants';
import type { AppConfigService } from '../config/app-config.service';

const EXPRESS_POWERED_BY_SETTING = 'x-powered-by';

/**
 * Общая настройка HTTP-приложения: префикс `/api`, версии `/v1`, CORS.
 * Используется сервером, e2e-тестами и экспортом OpenAPI — чтобы пути совпадали.
 * Глобальные фильтр и пайп подключены в AppModule (APP_FILTER/APP_PIPE).
 */
export function configureApp(
  app: NestExpressApplication,
  config: AppConfigService,
): void {
  app.setGlobalPrefix(API_GLOBAL_PREFIX);
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: API_DEFAULT_VERSION,
  });
  app.enableCors({
    origin: config.get('CORS_ORIGINS'),
    credentials: true,
    exposedHeaders: [HttpHeader.RequestId],
  });
  app.disable(EXPRESS_POWERED_BY_SETTING);
  app.enableShutdownHooks();
}

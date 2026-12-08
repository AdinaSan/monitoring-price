import { VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import {
  API_DEFAULT_VERSION,
  API_GLOBAL_PREFIX,
} from '../common/constants/api.constants';
import { HttpHeader } from '../common/constants/http-headers.constants';
import type { AppConfigService } from '../config/app-config.service';

const EXPRESS_POWERED_BY_SETTING = 'x-powered-by';
const EXPRESS_TRUST_PROXY_SETTING = 'trust proxy';
const CROSS_ORIGIN_RESOURCE_POLICY = 'cross-origin';

/**
 * Общая настройка HTTP-приложения: префикс `/api`, версии `/v1`, CORS, заголовки безопасности (helmet),
 * `trust proxy`, предельный размер тела запроса (BE-6.02).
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
    exposedHeaders: [HttpHeader.RequestId, HttpHeader.ContentDisposition],
  });
  app.disable(EXPRESS_POWERED_BY_SETTING);
  // BE-6.02: за прокси (Caddy) `req.ip` — адрес клиента из X-Forwarded-For (лимиты, журнал входов).
  app.set(EXPRESS_TRUST_PROXY_SETTING, config.get('TRUST_PROXY_HOPS'));
  app.useBodyParser('json', {
    limit: config.get('HTTP_JSON_BODY_LIMIT_BYTES'),
  });
  app.useBodyParser('urlencoded', {
    limit: config.get('HTTP_JSON_BODY_LIMIT_BYTES'),
    extended: false,
  });
  app.use(
    helmet({
      // API отдаёт JSON и файлы; CSP страниц — у reverse proxy админки и Mini App.
      // Swagger UI (если включён) работает со своими inline-скриптами.
      contentSecurityPolicy: false,
      // Фото и xlsx открываются со страниц админки на другом домене.
      crossOriginResourcePolicy: { policy: CROSS_ORIGIN_RESOURCE_POLICY },
    }),
  );
  app.enableShutdownHooks();
}

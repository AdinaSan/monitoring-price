import type { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  type OpenAPIObject,
  SwaggerModule,
} from '@nestjs/swagger';
import { OPENAPI_DOCUMENT_VERSION } from '../constants/api.constants';
import {
  ADMIN_SESSION_COOKIE,
  SecurityScheme,
} from '../constants/auth.constants';
import { API_TAG_GROUPS, API_TAGS } from './api-tags';
import { buildOpenApiDescription } from './openapi-description';
import {
  ADMIN_SESSION_SCHEME,
  MINI_APP_SESSION_SCHEME,
  SERVICE_TOKEN_SCHEME,
} from './security-schemes';

const OPENAPI_TITLE = 'Korzinka Price Monitoring API';
const TAG_GROUPS_EXTENSION = 'x-tagGroups';
const CONTROLLER_SUFFIX = /Controller$/;

/**
 * Собирает OpenAPI-документ по метаданным контроллеров.
 * Не требует подключения к БД/Redis — используется и сервером, и `openapi:export`.
 */
export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const builder = new DocumentBuilder()
    .setTitle(OPENAPI_TITLE)
    .setDescription(buildOpenApiDescription())
    .setVersion(OPENAPI_DOCUMENT_VERSION)
    .addCookieAuth(
      ADMIN_SESSION_COOKIE,
      ADMIN_SESSION_SCHEME,
      SecurityScheme.AdminSession,
    )
    .addBearerAuth(MINI_APP_SESSION_SCHEME, SecurityScheme.MiniAppSession)
    .addApiKey(SERVICE_TOKEN_SCHEME, SecurityScheme.ServiceToken)
    .addExtension(
      TAG_GROUPS_EXTENSION,
      API_TAG_GROUPS.filter((group) => group.tags.length > 0),
    );

  for (const tag of API_TAGS) {
    builder.addTag(tag.name, tag.description);
  }

  return SwaggerModule.createDocument(app, builder.build(), {
    operationIdFactory: buildOperationId,
  });
}

/** `HealthController.readiness` → `healthReadiness`: стабильные имена функций в сгенерированном клиенте. */
function buildOperationId(controllerKey: string, methodKey: string): string {
  const resource = controllerKey.replace(CONTROLLER_SUFFIX, '');
  const head = resource.charAt(0).toLowerCase() + resource.slice(1);
  const tail = methodKey.charAt(0).toUpperCase() + methodKey.slice(1);
  return `${head}${tail}`;
}

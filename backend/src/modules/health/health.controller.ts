import { SkipThrottle } from '@nestjs/throttler';
import { readinessFailure } from './readiness-failure';
import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  DiskHealthIndicator,
  HealthCheck,
  type HealthCheckResult,
  HealthCheckService,
} from '@nestjs/terminus';
import { HEALTH_ROUTE } from '../../common/constants/api.constants';
import {
  ApiErrorResponse,
  ApiErrorResponses,
} from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import { AppConfigService } from '../../config/app-config.service';
import { HealthCheckResponseSchema } from './dto/health-response.dto';
import {
  LIVENESS_OK_EXAMPLE,
  READINESS_FAILED_EXAMPLE,
  READINESS_OK_EXAMPLE,
} from './dto/health.examples';
import { HealthIndicatorKey, READY_ROUTE } from './health.constants';
import { DatabaseHealthIndicator } from './indicators/database.health';
import { RedisHealthIndicator } from './indicators/redis.health';

@ApiTags(ApiTag.System)
@Controller(HEALTH_ROUTE)
// Пробы оркестратора и мониторинга не должны упираться в лимит частоты.
@SkipThrottle()
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly database: DatabaseHealthIndicator,
    private readonly redis: RedisHealthIndicator,
    private readonly disk: DiskHealthIndicator,
    private readonly config: AppConfigService,
  ) {}

  @Get()
  @HealthCheck({ swaggerDocumentation: false })
  @ApiOperation({
    summary: 'Liveness: процесс жив',
    description: [
      'Проверка живости для оркестратора (Docker/Kubernetes `livenessProbe`) и uptime-мониторинга.',
      '',
      '- Кто вызывает: инфраструктура, без авторизации.',
      '- Не обращается к БД и Redis: отвечает 200, пока процесс способен обрабатывать HTTP.',
      '- Если не отвечает — процесс нужно перезапустить.',
      '- Ответ не кэшируется (`Cache-Control: no-cache, no-store, must-revalidate`) и не пишется в access-лог.',
    ].join('\n'),
  })
  @ApiOkResponse({
    description: 'Процесс жив.',
    standardSchema: HealthCheckResponseSchema,
    example: LIVENESS_OK_EXAMPLE,
  })
  @ApiErrorResponses(ErrorCode.INTERNAL_ERROR)
  liveness(): Promise<HealthCheckResult> {
    return this.health.check([]);
  }

  @Get(READY_ROUTE)
  @HealthCheck({ swaggerDocumentation: false })
  @ApiOperation({
    summary: 'Readiness: сервис готов принимать трафик',
    description: [
      'Проверка готовности для балансировщика (Kubernetes `readinessProbe`) и мониторинга.',
      '',
      '- Кто вызывает: инфраструктура, без авторизации.',
      '- Проверяет PostgreSQL (`SELECT 1`), Redis (`PING`) и свободное место на диске.',
      '- Каждая проверка ограничена таймаутом HEALTH_CHECK_TIMEOUT_MS; проверки идут параллельно.',
      '- Порог диска — HEALTH_DISK_THRESHOLD_PERCENT занятого места на HEALTH_DISK_PATH.',
      '- Любая проверка `down` → 503 `SERVICE_UNAVAILABLE`; в `details.checks` — только `up`/`down` по каждой зависимости, тексты ошибок — в логе (BE-6.02).',
      '- Ответ не кэшируется и не пишется в access-лог; отказ пишется в лог ошибок.',
    ].join('\n'),
  })
  @ApiOkResponse({
    description: 'Все зависимости доступны.',
    standardSchema: HealthCheckResponseSchema,
    example: READINESS_OK_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.SERVICE_UNAVAILABLE, {
    description:
      'Хотя бы одна зависимость недоступна; `details` — `{status: "error", checks: {database|redis|disk: "up"|"down"}}`.',
    details: READINESS_FAILED_EXAMPLE,
  })
  @ApiErrorResponses(ErrorCode.INTERNAL_ERROR)
  async readiness(): Promise<HealthCheckResult> {
    const timeoutMs = this.config.get('HEALTH_CHECK_TIMEOUT_MS');
    return this.health
      .check([
        this.database.check(HealthIndicatorKey.Database, timeoutMs),
        this.redis.check(HealthIndicatorKey.Redis, timeoutMs),
        this.disk
          .checkStorage(HealthIndicatorKey.Disk, {
            path: this.config.get('HEALTH_DISK_PATH'),
            thresholdPercent: this.config.get('HEALTH_DISK_THRESHOLD_PERCENT'),
          })
          .withTimeout(timeoutMs),
      ])
      .catch((error: unknown) => {
        throw readinessFailure(error);
      });
  }
}

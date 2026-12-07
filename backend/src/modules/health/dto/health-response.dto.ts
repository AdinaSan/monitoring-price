import { HealthCheckStatus, HealthIndicatorStatus } from '@nestjs/terminus';
import { z } from 'zod';

export const HealthIndicatorStateSchema = z
  .object({
    status: z.enum(HealthIndicatorStatus).meta({
      description:
        'Состояние зависимости: `up` — работает, `degraded` — работает медленно, `down` — недоступна.',
      example: HealthIndicatorStatus.UP,
    }),
    responseTime: z.number().min(0).meta({
      description: 'Длительность проверки, миллисекунды.',
      example: 3,
    }),
    message: z.string().optional().meta({
      description:
        'Причина отказа (только для `down`): текст ошибки драйвера или `timeout`.',
      example: 'connect ECONNREFUSED 127.0.0.1:5432',
    }),
  })
  .catchall(z.unknown())
  .meta({
    id: 'HealthIndicatorState',
    description:
      'Результат одной проверки. Формат @nestjs/terminus (поэтому `responseTime` в camelCase); проверка диска добавляет свои поля.',
  });

const healthIndicatorMap = (description: string) =>
  z
    .object({
      database: HealthIndicatorStateSchema.optional().meta({
        description: 'PostgreSQL: запрос `SELECT 1`.',
      }),
      redis: HealthIndicatorStateSchema.optional().meta({
        description: 'Redis: команда `PING`.',
      }),
      disk: HealthIndicatorStateSchema.optional().meta({
        description:
          'Свободное место на диске (порог — HEALTH_DISK_THRESHOLD_PERCENT занятого места).',
      }),
    })
    .meta({ description });

export const HealthCheckResponseSchema = z
  .object({
    status: z.enum(HealthCheckStatus).meta({
      description:
        'Итог: `ok` — всё работает; `degraded` — работает с деградацией; `error` и `shutting_down` приходят только в 503 (внутри `details` ошибки).',
      example: HealthCheckStatus.OK,
    }),
    info: healthIndicatorMap(
      'Проверки в состоянии `up` или `degraded`.',
    ).optional(),
    error: healthIndicatorMap('Проверки в состоянии `down`.').optional(),
    details: healthIndicatorMap('Все выполненные проверки.'),
  })
  .meta({
    id: 'HealthCheckResponse',
    description:
      'Результат health-проверки. Для liveness набор проверок пустой; для readiness — database, redis, disk.',
  });

export type HealthCheckResponse = z.infer<typeof HealthCheckResponseSchema>;

const dependencyState = (description: string) =>
  z.enum(['up', 'down']).optional().meta({ description });

/** `details` ответа 503 readiness (BE-6.02): только статусы, без текстов ошибок драйверов. */
export const ReadinessFailureSchema = z
  .object({
    status: z
      .literal('error')
      .meta({ description: 'Сервис не готов принимать трафик.' }),
    checks: z
      .object({
        database: dependencyState('PostgreSQL.'),
        redis: dependencyState('Redis.'),
        disk: dependencyState('Свободное место на диске.'),
      })
      .meta({
        description:
          'Состояние каждой зависимости; причина отказа — только в логе сервера.',
      }),
  })
  .meta({ id: 'ReadinessFailure' });

export type ReadinessFailure = z.infer<typeof ReadinessFailureSchema>;

import { z } from 'zod';
import {
  PaginationQuerySchema,
  paginatedResponseSchema,
} from '../../../common/dto/pagination.dto';
import { AuditAction, AuditEntity } from '../audit.enums';

const datetime = () => z.iso.datetime({ offset: true });

export const AuditQuerySchema = PaginationQuerySchema.extend({
  entity: z.enum(AuditEntity).optional().meta({
    description:
      'Сущность (имя таблицы): `users` — сотрудники, `sessions` — сеансы.',
    example: AuditEntity.Users,
  }),
  entity_id: z.uuid().optional().meta({
    description: 'Идентификатор конкретного объекта сущности.',
    example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
  }),
  actor: z.uuid().optional().meta({
    description: 'Кто совершил действие (id сотрудника).',
    example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a00',
  }),
  action: z.enum(AuditAction).optional().meta({
    description: 'Код действия.',
    example: AuditAction.RoleChange,
  }),
  from: datetime().optional().meta({
    description: 'Начало периода включительно, ISO 8601 со смещением.',
    example: '2026-12-01T00:00:00+05:00',
  }),
  to: datetime().optional().meta({
    description: 'Конец периода, не включая, ISO 8601 со смещением.',
    example: '2026-12-08T00:00:00+05:00',
  }),
});

export type AuditQuery = z.infer<typeof AuditQuerySchema>;

export const AuditActorSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id сотрудника.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a00',
    }),
    full_name: z
      .string()
      .meta({ description: 'ФИО.', example: 'Рустам Саидов' }),
    login: z
      .string()
      .nullable()
      .meta({ description: 'Логин; `null` у оператора.', example: 'r.saidov' }),
  })
  .meta({ id: 'AuditActor', description: 'Автор действия.' });

export const AuditEntrySchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id записи.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a99',
    }),
    created_at: datetime().meta({
      description: 'Когда, ISO 8601.',
      example: '2026-12-06T10:15:00.000Z',
    }),
    actor: AuditActorSchema.nullable().meta({
      description:
        'Кто совершил действие; `null` — система (фоновая задача, сид).',
    }),
    entity: z.string().meta({
      description: 'Сущность (имя таблицы).',
      example: AuditEntity.Users,
    }),
    entity_id: z.uuid().nullable().meta({
      description:
        'Id объекта; `null` — действие над набором (например, «все сеансы»).',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
    }),
    action: z.string().meta({
      description: `Код действия: ${Object.values(AuditAction)
        .map((action) => `\`${action}\``)
        .join(', ')}.`,
      example: AuditAction.RoleChange,
    }),
    diff: z
      .record(z.string(), z.unknown())
      .nullable()
      .meta({
        description:
          'Что изменилось: `{ "поле": { "old": …, "new": … } }` или сведения о действии. Пароли, хеши и токены не пишутся никогда.',
        example: { role: { old: 'manager', new: 'approver' } },
      }),
    ip: z
      .string()
      .nullable()
      .meta({ description: 'IP клиента.', example: '10.0.0.15' }),
    user_agent: z.string().nullable().meta({
      description: 'User-Agent браузера (до 512 символов).',
      example:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
    }),
    request_id: z.string().nullable().meta({
      description: 'X-Request-Id запроса — для поиска в логах.',
      example: '5b0f8e1c-4a7d-4f62-9c1e-2d3b4a5c6d7e',
    }),
  })
  .meta({ id: 'AuditEntry', description: 'Запись журнала аудита.' });

export type AuditEntry = z.infer<typeof AuditEntrySchema>;

export const AuditPageSchema = paginatedResponseSchema(
  AuditEntrySchema,
  'AuditPage',
);

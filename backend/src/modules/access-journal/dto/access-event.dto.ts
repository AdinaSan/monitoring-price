import { z } from 'zod';
import { AccessEventType } from '../../../common/enums';
import {
  paginatedResponseSchema,
  PaginationQuerySchema,
} from '../../../common/dto/pagination.dto';

const EVENT_DESCRIPTION = [
  'Событие журнала доступа:',
  '`invite_created` — приглашение выдано (создание оператора или восстановление);',
  '`invite_reissued` — ссылка перевыпущена, старая погашена;',
  '`invite_revoked` — ссылку отозвал офис;',
  '`activated` — оператор вошёл по ссылке, номер совпал, Telegram привязан;',
  '`phone_mismatch` — попытка входа с другим номером (в `phone` — номер из Telegram), офису — «Отказ»;',
  '`invite_rejected` — попытка по устаревшей или уже использованной ссылке (`details.reason`);',
  '`access_disabled` — офис отвязал оператора (доступ закрыт, сессии завершены, маркет освобождён);',
  '`access_restored` — офис вернул доступ (выдана новая ссылка);',
  '`stranger_rejected`, `role_changed` — зарезервированы.',
].join(' ');

export const AccessEventSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id записи.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a70',
    }),
    created_at: z.iso.datetime({ offset: true }).meta({
      description: 'Когда произошло.',
      example: '2026-11-02T03:57:00.000Z',
    }),
    event: z.enum(AccessEventType).meta({
      description: EVENT_DESCRIPTION,
      example: AccessEventType.PhoneMismatch,
    }),
    actor: z
      .object({
        id: z.uuid().meta({
          description: 'Id сотрудника офиса.',
          example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
        }),
        full_name: z.string().meta({
          description: 'ФИО сотрудника.',
          example: 'Малика Турсунова',
        }),
      })
      .nullable()
      .meta({
        description:
          'Сотрудник офиса, совершивший действие; `null` — сам оператор (через бота) или система.',
      }),
    telegram_id: z.int().nullable().meta({
      description:
        'Telegram-аккаунт, с которого была попытка или активация; `null` — действие офиса.',
      example: 123456789,
    }),
    phone: z.string().nullable().meta({
      description:
        'Номер из контакта Telegram (E.164) — только у `phone_mismatch` и `activated`; иначе `null`.',
      example: '+998935551234',
    }),
    invitation_id: z.uuid().nullable().meta({
      description:
        'Приглашение, к которому относится событие; `null` — без приглашения.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a71',
    }),
    details: z
      .record(z.string(), z.unknown())
      .nullable()
      .meta({
        description:
          'Подробности: `reason` (`expired`, `used`, `not_found`), `invitation_revoked`, `sessions_revoked`, `released_task_id`, `previous_invitation_id`.',
        example: { invitation_revoked: true },
      }),
  })
  .meta({
    id: 'AccessEvent',
    description: 'Запись журнала доступа оператора.',
  });

export type AccessEvent = z.infer<typeof AccessEventSchema>;

export const AccessEventPageSchema = paginatedResponseSchema(
  AccessEventSchema,
  'AccessEventPage',
);

export const AccessEventsQuerySchema = PaginationQuerySchema;

export type AccessEventsQuery = z.infer<typeof AccessEventsQuerySchema>;

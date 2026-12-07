import { z } from 'zod';
import { ErrorResponseSchema } from '../../../common/dto/error-response.dto';
import { SyncConflictReason } from '../domain/offline-conflict';
import { AppRowSchema } from './app-row.dto';
import { APP_ROWS_IDS } from './app-rows.examples';
import { UpdateRowRequestSchema } from './update-row.dto';

/** Сколько изменений принимает один пакет; больше — телефон шлёт несколькими пакетами. */
export const OFFLINE_SYNC_MAX_ITEMS = 100;

/** Итог одного изменения из очереди. */
export enum SyncItemStatus {
  /** Сохранено (или уже было сохранено раньше с тем же ключом). */
  Applied = 'applied',
  /** Не применено: приоритет у офиса; `row` — актуальная строка. */
  Conflict = 'conflict',
  /** Ошибка данных или доступа; изменение убрать из очереди и показать `error`. */
  Rejected = 'rejected',
}

export const SyncRowItemSchema = z
  .object({
    key: z.uuid().meta({
      description:
        'Ключ идемпотентности изменения — тот же, что телефон слал бы в `Idempotency-Key` для `PATCH /app/rows/{id}`. Повтор (в т.ч. после потерянного ответа на PATCH) не создаёт дубль.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f7a01',
    }),
    row_id: z
      .uuid()
      .meta({ description: 'Id строки задания.', example: APP_ROWS_IDS.rowId }),
    saved_at: z.iso.datetime({ offset: true }).meta({
      description:
        'Когда оператор сохранил строку на телефоне, ISO 8601. Становится временем ввода (не позже времени сервера).',
      example: '2026-12-14T10:05:00+05:00',
    }),
    change: UpdateRowRequestSchema.meta({
      description:
        'Тело, как у `PATCH /app/rows/{id}`, с версией строки, которую видел телефон.',
    }),
  })
  .meta({ id: 'SyncRowItem' });

export const SyncRowsRequestSchema = z
  .object({
    items: z
      .array(SyncRowItemSchema)
      .min(1)
      .max(OFFLINE_SYNC_MAX_ITEMS)
      .meta({
        description: `Изменения в порядке ввода, до ${String(OFFLINE_SYNC_MAX_ITEMS)} в пакете. Одна строка — одно изменение (последнее), телефон схлопывает правки одной строки.`,
      }),
  })
  .meta({ id: 'SyncRowsRequest' });

export type SyncRowsRequest = z.infer<typeof SyncRowsRequestSchema>;
export type SyncRowItem = z.infer<typeof SyncRowItemSchema>;

export const SyncRowResultSchema = z
  .object({
    key: z.uuid().meta({
      description: 'Ключ изменения из запроса.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    row_id: z.uuid().meta({
      description: 'Id строки.',
      example: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a01',
    }),
    status: z.enum(SyncItemStatus).meta({
      description:
        '`applied` — сохранено; `conflict` — не применено, у офиса приоритет; `rejected` — ошибка (см. `error`).',
    }),
    conflict_reason: z.enum(SyncConflictReason).nullable().meta({
      description:
        'Для `conflict`: `office_checked` — строку принял офис; `row_changed` — строку уже изменили; `task_taken` — блокировка истекла и маркет взял другой; `task_closed` — маркет принят или закрыт.',
    }),
    marked: z.boolean().meta({
      description:
        'Конфликт после истечения блокировки: строка помечена для офиса, присланные значения сохранены в истории (`offline_conflict`).',
      example: false,
    }),
    row: AppRowSchema.nullable().meta({
      description:
        'Строка после синхронизации (`applied`) или актуальная строка (`conflict`).',
    }),
    error: ErrorResponseSchema.nullable().meta({
      description: 'Для `rejected`: ошибка в едином формате (422, 404, 403…).',
    }),
  })
  .meta({ id: 'SyncRowResult' });

export type SyncRowResult = z.infer<typeof SyncRowResultSchema>;

export const SyncRowsResponseSchema = z
  .object({
    results: z
      .array(SyncRowResultSchema)
      .meta({ description: 'Итоги в порядке `items`.' }),
  })
  .meta({ id: 'SyncRowsResponse' });

export type SyncRowsResponse = z.infer<typeof SyncRowsResponseSchema>;

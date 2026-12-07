import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import type { AccessEventType } from '../../common/enums';
import { isRecord } from '../../common/utils/is-record';
import type { DbExecutor } from '../../database/database.types';
import {
  AccessEventsRepository,
  type AccessEventRow,
} from './access-events.repository';
import type { AccessEvent, AccessEventsQuery } from './dto/access-event.dto';

export interface AccessJournalEntry {
  event: AccessEventType;
  userId: string | null;
  invitationId?: string | null;
  /** Сотрудник офиса; `null` — сам оператор через бота или система. */
  actorId?: string | null;
  telegramId?: number | null;
  /** Номер из контакта Telegram (E.164). */
  phone?: string | null;
  details?: Record<string, unknown> | null;
}

/**
 * Журнал доступа операторов (BE-1.13; ТЗ §2, §11): приглашение, перевыпуск, отзыв, активация,
 * «номер не совпал», отвязка, восстановление. Пишется в той же транзакции, что и изменение.
 */
@Injectable()
export class AccessJournalService {
  constructor(private readonly repository: AccessEventsRepository) {}

  record(entry: AccessJournalEntry, executor?: DbExecutor): Promise<void> {
    return this.repository.insert(
      {
        event: entry.event,
        userId: entry.userId,
        invitationId: entry.invitationId ?? null,
        actorId: entry.actorId ?? null,
        telegramId: entry.telegramId ?? null,
        phone: entry.phone ?? null,
        details: entry.details ?? null,
      },
      executor,
    );
  }

  hasEvent(
    invitationId: string,
    event: AccessEventType,
    telegramId: number,
    executor?: DbExecutor,
  ): Promise<boolean> {
    return this.repository.exists(invitationId, event, telegramId, executor);
  }

  async list(
    userId: string,
    query: AccessEventsQuery,
  ): Promise<Paginated<AccessEvent>> {
    const { items, total } = await this.repository.page({
      userId,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    return {
      items: items.map(({ event, actorFullName }) =>
        toAccessEvent(event, actorFullName),
      ),
      meta: toPaginationMeta(query, total),
    };
  }
}

function toAccessEvent(
  row: AccessEventRow,
  actorFullName: string | null,
): AccessEvent {
  return {
    id: row.id,
    created_at: row.createdAt.toISOString(),
    event: row.event,
    actor:
      row.actorId === null || actorFullName === null
        ? null
        : { id: row.actorId, full_name: actorFullName },
    telegram_id: row.telegramId,
    phone: row.phone,
    invitation_id: row.invitationId,
    details: isRecord(row.details) ? row.details : null,
  };
}

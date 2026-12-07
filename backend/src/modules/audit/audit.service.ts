import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import type { ActorContext } from '../../common/http/actor-context';
import { isRecord } from '../../common/utils/is-record';
import type { DbExecutor } from '../../database/database.types';
import { type AuditDiff, sanitizeAuditDiff } from './audit-diff';
import type { AuditAction, AuditEntity } from './audit.enums';
import { AuditRepository } from './audit.repository';
import type { AuditEntry, AuditQuery } from './dto/audit.dto';

export interface AuditRecord {
  /** `null` — действие системы (фоновая задача). */
  actor: ActorContext | null;
  entity: AuditEntity;
  entityId: string | null;
  action: AuditAction;
  diff?: AuditDiff | null;
}

/**
 * Журнал аудита (BE-1.09): кто, когда, что изменил. Пишите запись в той же транзакции,
 * что и само изменение (`executor`), чтобы журнал не расходился с данными.
 * Diff очищается от паролей, хешей и токенов здесь, даже если вызывающий их передал.
 */
@Injectable()
export class AuditService {
  constructor(private readonly repository: AuditRepository) {}

  async record(entry: AuditRecord, executor?: DbExecutor): Promise<void> {
    const diff =
      entry.diff === undefined || entry.diff === null
        ? null
        : sanitizeAuditDiff(entry.diff);
    await this.repository.insert(
      {
        actorId: entry.actor?.actorId ?? null,
        entity: entry.entity,
        entityId: entry.entityId,
        action: entry.action,
        diff,
        ip: entry.actor?.ip ?? null,
        userAgent: entry.actor?.userAgent ?? null,
        requestId: entry.actor?.requestId ?? null,
      },
      executor,
    );
  }

  async list(query: AuditQuery): Promise<Paginated<AuditEntry>> {
    const { items, total } = await this.repository.list({
      entity: query.entity,
      entityId: query.entity_id,
      actorId: query.actor,
      action: query.action,
      from: query.from === undefined ? undefined : new Date(query.from),
      to: query.to === undefined ? undefined : new Date(query.to),
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    return {
      items: items.map(({ entry, actorFullName, actorLogin }) => ({
        id: entry.id,
        created_at: entry.createdAt.toISOString(),
        actor:
          entry.actorId === null || actorFullName === null
            ? null
            : {
                id: entry.actorId,
                full_name: actorFullName,
                login: actorLogin,
              },
        entity: entry.entity,
        entity_id: entry.entityId,
        action: entry.action,
        diff: isRecord(entry.diff) ? entry.diff : null,
        ip: entry.ip,
        user_agent: entry.userAgent,
        request_id: entry.requestId,
      })),
      meta: toPaginationMeta(query, total),
    };
  }
}

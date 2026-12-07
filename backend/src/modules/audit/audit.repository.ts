import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, gte, lt, type SQL } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { auditLog, users } from '../../database/schema';

export interface NewAuditRow {
  actorId: string | null;
  entity: string;
  entityId: string | null;
  action: string;
  diff: unknown;
  ip: string | null;
  userAgent: string | null;
  requestId: string | null;
}

export interface AuditFilter {
  entity?: string;
  entityId?: string;
  actorId?: string;
  action?: string;
  from?: Date;
  to?: Date;
  limit: number;
  offset: number;
}

@Injectable()
export class AuditRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async insert(
    row: NewAuditRow,
    executor: DbExecutor = this.db,
  ): Promise<void> {
    await executor.insert(auditLog).values(row);
  }

  async list(filter: AuditFilter) {
    const where = and(...this.conditions(filter));
    const [items, [total]] = await Promise.all([
      this.db
        .select({
          entry: auditLog,
          actorFullName: users.fullName,
          actorLogin: users.login,
        })
        .from(auditLog)
        .leftJoin(users, eq(users.id, auditLog.actorId))
        .where(where)
        .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
        .limit(filter.limit)
        .offset(filter.offset),
      this.db.select({ value: count() }).from(auditLog).where(where),
    ]);
    return { items, total: total?.value ?? 0 };
  }

  private conditions(filter: AuditFilter): (SQL | undefined)[] {
    return [
      filter.entity === undefined
        ? undefined
        : eq(auditLog.entity, filter.entity),
      filter.entityId === undefined
        ? undefined
        : eq(auditLog.entityId, filter.entityId),
      filter.actorId === undefined
        ? undefined
        : eq(auditLog.actorId, filter.actorId),
      filter.action === undefined
        ? undefined
        : eq(auditLog.action, filter.action),
      filter.from === undefined
        ? undefined
        : gte(auditLog.createdAt, filter.from),
      filter.to === undefined ? undefined : lt(auditLog.createdAt, filter.to),
    ];
  }
}

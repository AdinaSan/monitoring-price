import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { type ChangeSource, RowEventAction } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { rowEvents, taskRows, tasks, users } from '../../database/schema';
import type { PartialRowSnapshot } from './row-snapshot';

export interface NewRowEvent {
  rowId: string;
  actorId: string | null;
  action: RowEventAction;
  source: ChangeSource;
  before: PartialRowSnapshot | null;
  after: PartialRowSnapshot | null;
  comment: string | null;
  reason: string | null;
  rowVersion: number;
  at: Date;
}

/** `row_events` — журнал строки, только добавление. */
@Injectable()
export class RowHistoryRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async insert(executor: DbExecutor, events: readonly NewRowEvent[]) {
    if (events.length === 0) {
      return;
    }
    await executor.insert(rowEvents).values(
      events.map((event) => ({
        rowId: event.rowId,
        actorId: event.actorId,
        action: event.action,
        source: event.source,
        oldValue: event.before,
        newValue: event.after,
        comment: event.comment,
        reason: event.reason,
        rowVersion: event.rowVersion,
        createdAt: event.at,
      })),
    );
  }

  /** Регион задания строки — для проверки зоны видимости; `undefined` — строки нет. */
  async rowRegion(rowId: string): Promise<string | undefined> {
    const [row] = await this.db
      .select({ regionId: tasks.regionId })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .where(eq(taskRows.id, rowId));
    return row?.regionId;
  }

  list(rowId: string) {
    return this.db
      .select({
        event: rowEvents,
        actorName: users.fullName,
        actorRole: users.role,
      })
      .from(rowEvents)
      .leftJoin(users, eq(users.id, rowEvents.actorId))
      .where(eq(rowEvents.rowId, rowId))
      .orderBy(asc(rowEvents.createdAt), asc(rowEvents.id));
  }

  /** Последний комментарий возврата на доработку по каждой строке (причина «На доработке»). */
  async lastReturnComments(
    rowIds: readonly string[],
    executor: DbExecutor = this.db,
  ): Promise<Map<string, string>> {
    if (rowIds.length === 0) {
      return new Map();
    }
    const rows = await executor
      .selectDistinctOn([rowEvents.rowId], {
        rowId: rowEvents.rowId,
        comment: rowEvents.comment,
      })
      .from(rowEvents)
      .where(
        and(
          inArray(rowEvents.rowId, [...rowIds]),
          eq(rowEvents.action, RowEventAction.Return),
        ),
      )
      .orderBy(rowEvents.rowId, desc(rowEvents.createdAt));
    const comments = new Map<string, string>();
    for (const row of rows) {
      if (row.comment !== null) {
        comments.set(row.rowId, row.comment);
      }
    }
    return comments;
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { RowEventAction, type RowStatus } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database, DbExecutor } from '../../../database/database.types';
import { rowEvents, users } from '../../../database/schema';
import {
  OFFICE_FEEDBACK_STATUSES,
  type OfficeEvent,
  type OfficeFeedback,
  officeFeedback,
} from '../domain/office-feedback';

const OFFICE_ACTIONS = [
  RowEventAction.Return,
  RowEventAction.Accept,
  RowEventAction.Edit,
  RowEventAction.Thanks,
];

/**
 * Обратная связь офиса по строкам — один запрос на все строки «На доработке» и «Проверено офисом»:
 * последнее событие каждого действия офиса (DISTINCT ON строка + действие) с именем сотрудника.
 */
@Injectable()
export class OfficeFeedbackRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async forRows(
    rows: ReadonlyArray<{ id: string; status: RowStatus }>,
    executor: DbExecutor = this.db,
  ): Promise<Map<string, OfficeFeedback>> {
    const ids = rows
      .filter(({ status }) => OFFICE_FEEDBACK_STATUSES.includes(status))
      .map(({ id }) => id);
    const events = new Map<string, OfficeEvent[]>();
    if (ids.length > 0) {
      const found = await executor
        .selectDistinctOn([rowEvents.rowId, rowEvents.action], {
          rowId: rowEvents.rowId,
          action: rowEvents.action,
          comment: rowEvents.comment,
          reason: rowEvents.reason,
          rowVersion: rowEvents.rowVersion,
          at: rowEvents.createdAt,
          actorName: users.fullName,
        })
        .from(rowEvents)
        .leftJoin(users, eq(users.id, rowEvents.actorId))
        .where(
          and(
            inArray(rowEvents.rowId, ids),
            inArray(rowEvents.action, OFFICE_ACTIONS),
          ),
        )
        .orderBy(
          rowEvents.rowId,
          rowEvents.action,
          desc(rowEvents.createdAt),
          desc(rowEvents.id),
        );
      for (const { rowId, ...event } of found) {
        events.set(rowId, [...(events.get(rowId) ?? []), event]);
      }
    }
    return new Map(
      rows.map(({ id, status }) => [
        id,
        officeFeedback(status, events.get(id) ?? []),
      ]),
    );
  }
}

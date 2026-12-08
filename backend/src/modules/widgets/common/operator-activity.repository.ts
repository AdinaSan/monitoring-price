import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  count,
  countDistinct,
  eq,
  inArray,
  isNotNull,
  ne,
  sql,
} from 'drizzle-orm';
import { ChangeSource, RowEventAction, RowStatus } from '../../../common/enums';
import { MS_PER_MINUTE, MS_PER_SECOND } from '../../../common/time/clock';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import {
  rowEvents,
  taskLocks,
  taskRows,
  tasks,
  users,
} from '../../../database/schema';
import { visibleTasksOf } from '../../wave-weeks/task-visibility';
import type { WaveVisibility } from '../../wave-weeks/wave-weeks.repository';
import type {
  OperatorEvents,
  OperatorRows,
  OperatorVisits,
} from '../domain/operator-activity';

const SECONDS_PER_MINUTE = MS_PER_MINUTE / MS_PER_SECOND;

/** Длительность визита: от взятия маркета до последней активности в нём, минуты. */
export const visitMinutes =
  sql<number>`coalesce(sum(extract(epoch from (${taskLocks.lastActivityAt} - ${taskLocks.lockedAt}))), 0) / ${SECONDS_PER_MINUTE}`.mapWith(
    Number,
  );

const isReturn = sql`${rowEvents.action} = ${RowEventAction.Return}`;
const isCorrection = sql`${rowEvents.action} = ${RowEventAction.Edit} and ${rowEvents.source} = ${ChangeSource.Admin}`;

/**
 * Работа операторов в волнах (BE-7.04, «Рейтинг операторов», «Качество ввода»): отмеченные строки
 * (`entered_by`), замечания офиса по ним (`row_events`: возврат, правка цены) и визиты (`task_locks`).
 */
@Injectable()
export class OperatorActivityRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  rows(
    waveIds: readonly string[],
    visibility: WaveVisibility,
  ): Promise<OperatorRows[]> {
    return this.db
      .select({
        operatorId: users.id,
        fullName: users.fullName,
        rows: count(),
        withWarnings:
          sql<number>`count(*) filter (where cardinality(${taskRows.warnings}) > 0)`.mapWith(
            Number,
          ),
        stores: countDistinct(taskRows.taskId),
      })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .innerJoin(users, eq(users.id, taskRows.enteredBy))
      .where(
        and(
          visibleTasksOf(waveIds, visibility),
          ne(taskRows.status, RowStatus.NotMarked),
        ),
      )
      .groupBy(users.id, users.fullName);
  }

  events(
    waveIds: readonly string[],
    visibility: WaveVisibility,
  ): Promise<OperatorEvents[]> {
    const operatorId = sql<string>`${taskRows.enteredBy}`;
    return this.db
      .select({
        operatorId,
        returned:
          sql<number>`count(distinct ${rowEvents.rowId}) filter (where ${isReturn})`.mapWith(
            Number,
          ),
        corrected:
          sql<number>`count(distinct ${rowEvents.rowId}) filter (where ${isCorrection})`.mapWith(
            Number,
          ),
        errors:
          sql<number>`count(distinct ${rowEvents.rowId}) filter (where (${isReturn}) or (${isCorrection}))`.mapWith(
            Number,
          ),
      })
      .from(rowEvents)
      .innerJoin(taskRows, eq(taskRows.id, rowEvents.rowId))
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .where(
        and(
          visibleTasksOf(waveIds, visibility),
          isNotNull(taskRows.enteredBy),
          inArray(rowEvents.action, [
            RowEventAction.Return,
            RowEventAction.Edit,
          ]),
        ),
      )
      .groupBy(taskRows.enteredBy);
  }

  visits(
    waveIds: readonly string[],
    visibility: WaveVisibility,
  ): Promise<OperatorVisits[]> {
    return this.db
      .select({
        operatorId: users.id,
        fullName: users.fullName,
        visits: count(),
        minutes: visitMinutes,
      })
      .from(taskLocks)
      .innerJoin(tasks, eq(tasks.id, taskLocks.taskId))
      .innerJoin(users, eq(users.id, taskLocks.lockedBy))
      .where(visibleTasksOf(waveIds, visibility))
      .groupBy(users.id, users.fullName);
  }
}

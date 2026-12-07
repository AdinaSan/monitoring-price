import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, gte, lt, ne, sql } from 'drizzle-orm';
import { RowStatus } from '../../common/enums';
import { MS_PER_MINUTE, MS_PER_SECOND } from '../../common/time/clock';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import {
  chains,
  stores,
  taskLocks,
  taskRows,
  tasks,
} from '../../database/schema';

/** Период в моментах: `[from, to)`. */
export interface InstantRange {
  from: Date;
  to: Date;
}

const DAY_FORMAT = 'YYYY-MM-DD';
const SECONDS_PER_MINUTE = MS_PER_MINUTE / MS_PER_SECOND;
/** Группировка по номеру колонки: выражение дня с параметрами нельзя повторить в GROUP BY. */
const BY_FIRST_COLUMN = sql.raw('1');

/** Длительность визита: от взятия маркета до последней активности в нём, минуты. */
const visitMinutes =
  sql<number>`coalesce(sum(extract(epoch from (${taskLocks.lastActivityAt} - ${taskLocks.lockedAt}))), 0) / ${SECONDS_PER_MINUTE}`.mapWith(
    Number,
  );

/**
 * Статистика оператора (BE-5.13): визиты — блокировки маркетов (`task_locks`, индекс
 * `(locked_by, locked_at)`), отмеченные строки — `task_rows.entered_by/entered_at`
 * (индекс `task_rows_entered_by_idx`). Всё агрегируется в SQL по дням `APP_TZ`.
 */
@Injectable()
export class OperatorStatsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  visitsByDay(operatorId: string, range: InstantRange, timeZone: string) {
    const day = sql<string>`to_char(${taskLocks.lockedAt} at time zone ${timeZone}, ${DAY_FORMAT})`;
    return this.db
      .select({ date: day, visits: count(), minutes: visitMinutes })
      .from(taskLocks)
      .where(this.visitsIn(operatorId, range))
      .groupBy(BY_FIRST_COLUMN);
  }

  rowsByDay(operatorId: string, range: InstantRange, timeZone: string) {
    const day = sql<string>`to_char(${taskRows.enteredAt} at time zone ${timeZone}, ${DAY_FORMAT})`;
    return this.db
      .select({
        date: day,
        rows: count(),
        withWarnings:
          sql<number>`count(*) filter (where cardinality(${taskRows.warnings}) > 0)`.mapWith(
            Number,
          ),
      })
      .from(taskRows)
      .where(
        and(
          eq(taskRows.enteredBy, operatorId),
          gte(taskRows.enteredAt, range.from),
          lt(taskRows.enteredAt, range.to),
          ne(taskRows.status, RowStatus.NotMarked),
        ),
      )
      .groupBy(BY_FIRST_COLUMN);
  }

  /** «Где собирал»: маркеты с наибольшим числом визитов. */
  visitsByStore(operatorId: string, range: InstantRange, limit: number) {
    const visits = count();
    return this.db
      .select({
        store: {
          id: stores.id,
          name: stores.name,
          chainName: chains.name,
          kind: chains.kind,
        },
        visits,
        minutes: visitMinutes,
      })
      .from(taskLocks)
      .innerJoin(tasks, eq(tasks.id, taskLocks.taskId))
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .where(this.visitsIn(operatorId, range))
      .groupBy(stores.id, stores.name, chains.name, chains.kind)
      .orderBy(desc(visits), stores.name)
      .limit(limit);
  }

  private visitsIn(operatorId: string, range: InstantRange) {
    return and(
      eq(taskLocks.lockedBy, operatorId),
      gte(taskLocks.lockedAt, range.from),
      lt(taskLocks.lockedAt, range.to),
    );
  }
}

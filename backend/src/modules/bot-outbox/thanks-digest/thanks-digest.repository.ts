import { Inject, Injectable } from '@nestjs/common';
import { and, gte, inArray, isNotNull, lt, sql } from 'drizzle-orm';
import { RowEventAction } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import { rowEvents, taskRows } from '../../../database/schema';

/** Итог дня оператора: сколько его строк офис принял и сколько раз сказал спасибо. */
export interface OperatorDayFeedback {
  operatorId: string;
  /** Принятых строк (каждая строка один раз, даже если принимали повторно). */
  accepted: number;
  /** Благодарностей. */
  thanks: number;
}

/**
 * Отзывы офиса за день по операторам (BE-4.08, сводка в 19:00). Строка относится к оператору,
 * который ввёл цену (`task_rows.entered_by`), — как в статистике операторов (Q-53).
 */
@Injectable()
export class ThanksDigestRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async feedbackBetween(from: Date, to: Date): Promise<OperatorDayFeedback[]> {
    const rows = await this.db
      .select({
        operatorId: taskRows.enteredBy,
        accepted:
          sql<number>`count(distinct ${rowEvents.rowId}) filter (where ${rowEvents.action} = ${RowEventAction.Accept})`.mapWith(
            Number,
          ),
        thanks:
          sql<number>`count(*) filter (where ${rowEvents.action} = ${RowEventAction.Thanks})`.mapWith(
            Number,
          ),
      })
      .from(rowEvents)
      .innerJoin(taskRows, sql`${taskRows.id} = ${rowEvents.rowId}`)
      .where(
        and(
          inArray(rowEvents.action, [
            RowEventAction.Accept,
            RowEventAction.Thanks,
          ]),
          gte(rowEvents.createdAt, from),
          lt(rowEvents.createdAt, to),
          isNotNull(taskRows.enteredBy),
        ),
      )
      .groupBy(taskRows.enteredBy);
    return rows.flatMap((row) =>
      row.operatorId === null
        ? []
        : [
            {
              operatorId: row.operatorId,
              accepted: row.accepted,
              thanks: row.thanks,
            },
          ],
    );
  }
}

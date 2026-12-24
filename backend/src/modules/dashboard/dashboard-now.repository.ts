import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, inArray, or } from 'drizzle-orm';
import { RowStatus, WaveStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import {
  baskets,
  chains,
  stores,
  taskRows,
  tasks,
  waves,
} from '../../database/schema';
import { visibleRegion, visibleTasksOf } from '../wave-weeks/task-visibility';
import type { WaveVisibility } from '../wave-weeks/wave-weeks.repository';
import { OPEN_STATUSES } from './domain/now-counters';

/** Сборы, по которым сейчас есть работа, и их задания («Дашборд» → «Что сделать сегодня»). */
@Injectable()
export class DashboardNowRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /**
   * Идущие сборы с заданиями в зоне видимости и закрытые, где там остались незавершённые маркеты
   * (`OPEN_STATUSES`). Ближайший срок первым.
   */
  waves(visibility: WaveVisibility) {
    return this.db
      .selectDistinct({
        id: waves.id,
        basket: { id: baskets.id, code: baskets.code, name: baskets.name },
        startsAt: waves.startsAt,
        endsAt: waves.endsAt,
        status: waves.status,
      })
      .from(waves)
      .innerJoin(baskets, eq(baskets.id, waves.basketId))
      .innerJoin(tasks, eq(tasks.waveId, waves.id))
      .where(
        and(
          visibleRegion(visibility),
          or(
            eq(waves.status, WaveStatus.Active),
            inArray(tasks.status, [...OPEN_STATUSES]),
          ),
        ),
      )
      .orderBy(
        asc(waves.endsAt),
        asc(baskets.code),
        asc(waves.startsAt),
        asc(waves.id),
      );
  }

  /** Задания сборов: ближайший срок первым, внутри сбора — по сети и маркету, как в «Проверке». */
  tasks(waveIds: readonly string[], visibility: WaveVisibility) {
    return this.db
      .select({
        id: tasks.id,
        waveId: tasks.waveId,
        status: tasks.status,
        sentToApprovalAt: tasks.sentToApprovalAt,
      })
      .from(tasks)
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .innerJoin(baskets, eq(baskets.id, waves.basketId))
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .where(visibleTasksOf(waveIds, visibility))
      .orderBy(
        asc(waves.endsAt),
        asc(baskets.code),
        asc(waves.startsAt),
        asc(waves.id),
        asc(chains.name),
        asc(stores.name),
        asc(tasks.id),
      );
  }

  /** Строк «Внимание» по заданиям; заданий без таких строк в ответе нет. */
  async attentionRows(
    waveIds: readonly string[],
    visibility: WaveVisibility,
  ): Promise<Map<string, number>> {
    const rows = await this.db
      .select({ taskId: taskRows.taskId, value: count() })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .where(
        and(
          visibleTasksOf(waveIds, visibility),
          eq(taskRows.status, RowStatus.Attention),
        ),
      )
      .groupBy(taskRows.taskId);
    return new Map(rows.map((row) => [row.taskId, row.value]));
  }
}

import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import { LockReleaseReason, MarketStatus } from '../../../common/enums';
import { DomainEventBus } from '../../../common/events/domain-event-bus';
import {
  type DomainEvent,
  DomainEventType,
} from '../../../common/events/domain-events';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import { tasks } from '../../../database/schema';
import { TAKEABLE_STATUSES } from '../../locks/locks.constants';
import type {
  AutoFinishedTask,
  WaveClosedLock,
} from './wave-closing.repository';

/** Итог закрытия волны для событий после коммита. */
export interface WaveClosedChanges {
  waveId: string;
  notCollected: readonly AutoFinishedTask[];
  finished: readonly AutoFinishedTask[];
  released: readonly WaveClosedLock[];
}

/**
 * Доменные события волны — после коммита транзакции (контракт realtime-events.md):
 *
 * - создана волна → `tasks.assigned` на каждого оператора с назначенными маркетами
 *   (outbox бота «Новое задание», BE-3.11);
 * - перенесён срок → `task.changed` по незавершённым заданиям;
 * - закрыта волна → `task.changed` («Не собрано», «Собрано») и `task.released`
 *   (`wave_closed`) для снятых блокировок (SSE, BE-3.10).
 *
 * Сообщение оператору об автозавершении (`collection_auto_finished`) — S4.
 * TODO(BE-4.09): outbox бота для автозавершённых маркетов.
 */
@Injectable()
export class WaveNotifier {
  private readonly logger = new Logger(WaveNotifier.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly bus: DomainEventBus,
  ) {}

  /** Назначенные задания новой волны, сгруппированные по оператору. */
  async waveGenerated(waveId: string, at: Date): Promise<void> {
    const rows = await this.db
      .select({ id: tasks.id, operatorId: tasks.operatorId })
      .from(tasks)
      .where(and(eq(tasks.waveId, waveId), isNotNull(tasks.operatorId)))
      .orderBy(tasks.id);
    const byOperator = new Map<string, string[]>();
    for (const row of rows) {
      if (row.operatorId !== null) {
        byOperator.set(row.operatorId, [
          ...(byOperator.get(row.operatorId) ?? []),
          row.id,
        ]);
      }
    }
    const occurredAt = at.toISOString();
    await this.bus.publish(
      ...[...byOperator].map(([operatorId, taskIds]): DomainEvent => ({
        type: DomainEventType.TasksAssigned,
        waveId,
        operatorId,
        taskIds,
        occurredAt,
      })),
    );
  }

  /** Срок волны перенесён: офис и операторы перечитывают незавершённые задания (`task.changed`). */
  async waveRescheduled(waveId: string, at: Date): Promise<void> {
    const open = await this.db
      .select({
        id: tasks.id,
        regionId: tasks.regionId,
        status: tasks.status,
      })
      .from(tasks)
      .where(
        and(
          eq(tasks.waveId, waveId),
          inArray(tasks.status, [...TAKEABLE_STATUSES]),
        ),
      )
      .orderBy(tasks.id);
    const occurredAt = at.toISOString();
    await this.bus.publish(
      ...open.map((task): DomainEvent => ({
        type: DomainEventType.TaskChanged,
        taskId: task.id,
        waveId,
        regionId: task.regionId,
        status: task.status,
        occurredAt,
      })),
    );
  }

  async waveClosed(changes: WaveClosedChanges, at: Date): Promise<void> {
    const occurredAt = at.toISOString();
    const changed = (
      list: readonly AutoFinishedTask[],
      status: MarketStatus,
    ): DomainEvent[] =>
      list.map((task) => ({
        type: DomainEventType.TaskChanged,
        taskId: task.taskId,
        waveId: changes.waveId,
        regionId: task.regionId,
        status,
        occurredAt,
      }));
    const regionOf = new Map(
      changes.finished.map((task) => [task.taskId, task.regionId]),
    );
    // Блокировки снимаются только у автозавершённых заданий — регион берём оттуда.
    const released = changes.released.flatMap((lock): DomainEvent[] => {
      const regionId = regionOf.get(lock.taskId);
      return regionId === undefined
        ? []
        : [
            {
              type: DomainEventType.TaskReleased,
              taskId: lock.taskId,
              waveId: changes.waveId,
              regionId,
              operatorId: lock.operatorId,
              reason: LockReleaseReason.WaveClosed,
              occurredAt,
            },
          ];
    });
    await this.bus.publish(
      ...released,
      ...changed(changes.notCollected, MarketStatus.NotCollected),
      ...changed(changes.finished, MarketStatus.Collected),
    );
    for (const task of changes.finished) {
      this.logger.log(
        `collection_auto_finished: wave ${changes.waveId}, task ${task.taskId}, operator ${task.operatorId ?? 'none'}`,
      );
    }
  }
}

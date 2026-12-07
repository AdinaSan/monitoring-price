import { Injectable } from '@nestjs/common';
import {
  type DomainEvent,
  DomainEventType,
} from '../../common/events/domain-events';
import { lockHolderName } from '../locks/lock-holder-name';
import type {
  RowChangedData,
  TaskChangedData,
  TaskLockedData,
  TaskReleasedData,
} from './dto/realtime-events.dto';
import {
  isFreeTask,
  RealtimeAudienceRepository,
} from './realtime-audience.repository';
import { RealtimeEventName } from './realtime.constants';
import type { RealtimeEnvelope } from './realtime-envelope';

/** Доменное событие → событие SSE с адресатами (контракт realtime-events.md). */
@Injectable()
export class RealtimeEnvelopeFactory {
  constructor(private readonly audience: RealtimeAudienceRepository) {}

  /** `null` — событие не для SSE (`tasks.assigned`, `collection.finished`, `rows.returned` идут только в outbox бота; строки — через `row.changed`) или задания нет. */
  async fromDomainEvent(event: DomainEvent): Promise<RealtimeEnvelope | null> {
    if (
      event.type === DomainEventType.TasksAssigned ||
      event.type === DomainEventType.CollectionFinished ||
      event.type === DomainEventType.LockReminderDue ||
      event.type === DomainEventType.RowsReturned
    ) {
      return null;
    }
    const found = await this.audience.taskAudience(event.taskId);
    if (found === undefined) {
      return null;
    }
    const personal = [found.assigneeId, found.lockHolderId];
    const base = { regionId: event.regionId, freeTask: isFreeTask(found) };
    switch (event.type) {
      case DomainEventType.RowChanged: {
        const data: RowChangedData = {
          task_id: event.taskId,
          row_id: event.rowId,
          status: event.status,
          version: event.version,
        };
        return this.envelope(
          RealtimeEventName.RowChanged,
          data,
          base,
          personal,
        );
      }
      case DomainEventType.TaskChanged: {
        const data: TaskChangedData = {
          task_id: event.taskId,
          wave_id: event.waveId,
          status: event.status,
        };
        return this.envelope(
          RealtimeEventName.TaskChanged,
          data,
          base,
          personal,
        );
      }
      case DomainEventType.TaskLocked: {
        const fullName = await this.audience.fullName(event.operatorId);
        const data: TaskLockedData = {
          task_id: event.taskId,
          wave_id: event.waveId,
          expires_at: event.expiresAt,
          locked_by_name: fullName === null ? null : lockHolderName(fullName),
        };
        return this.envelope(RealtimeEventName.TaskLocked, data, base, [
          ...personal,
          event.operatorId,
        ]);
      }
      case DomainEventType.TaskReleased: {
        const data: TaskReleasedData = {
          task_id: event.taskId,
          wave_id: event.waveId,
          reason: event.reason,
        };
        return this.envelope(RealtimeEventName.TaskReleased, data, base, [
          ...personal,
          event.operatorId,
        ]);
      }
    }
  }

  private envelope(
    event: RealtimeEventName,
    data: Record<string, unknown>,
    base: Pick<RealtimeEnvelope['audience'], 'regionId' | 'freeTask'>,
    personal: readonly (string | null)[],
  ): RealtimeEnvelope {
    const operatorIds = [
      ...new Set(personal.filter((id): id is string => id !== null)),
    ];
    return { event, data, audience: { ...base, operatorIds } };
  }
}

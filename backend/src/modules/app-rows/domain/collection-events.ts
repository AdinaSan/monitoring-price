import {
  DomainEventType,
  type RowChangedEvent,
  type TaskChangedEvent,
} from '../../../common/events/domain-events';
import type { MarketStatus, RowStatus } from '../../../common/enums';

/** Задание, к которому относятся события строки. */
export interface EventTask {
  id: string;
  waveId: string;
  regionId: string;
}

export function rowChanged(
  task: EventTask,
  row: { id: string; status: RowStatus; version: number },
  at: Date,
): RowChangedEvent {
  return {
    type: DomainEventType.RowChanged,
    taskId: task.id,
    rowId: row.id,
    waveId: task.waveId,
    regionId: task.regionId,
    status: row.status,
    version: row.version,
    occurredAt: at.toISOString(),
  };
}

export function taskChanged(
  task: EventTask,
  status: MarketStatus,
  at: Date,
): TaskChangedEvent {
  return {
    type: DomainEventType.TaskChanged,
    taskId: task.id,
    waveId: task.waveId,
    regionId: task.regionId,
    status,
    occurredAt: at.toISOString(),
  };
}

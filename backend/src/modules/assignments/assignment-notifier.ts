import { Injectable } from '@nestjs/common';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import {
  type DomainEvent,
  DomainEventType,
} from '../../common/events/domain-events';
import { Clock } from '../../common/time/clock';
import type { ReassignedTask } from './assignments.repository';

/**
 * Офис назначил маркет на уже идущую волну: оператору уходит «Новое задание» в Telegram, а Mini App
 * обновляет список. Публикуется после коммита; снятие назначения оператора не тревожит.
 */
@Injectable()
export class AssignmentNotifier {
  constructor(
    private readonly bus: DomainEventBus,
    private readonly clock: Clock,
  ) {}

  async assigned(
    operatorId: string | null,
    tasks: readonly ReassignedTask[],
  ): Promise<void> {
    if (operatorId === null || tasks.length === 0) return;
    const occurredAt = this.clock.now().toISOString();
    const waveIds = [...new Set(tasks.map((task) => task.waveId))];
    await this.bus.publish(
      ...waveIds.map((waveId): DomainEvent => ({
        type: DomainEventType.TasksAssigned,
        waveId,
        operatorId,
        taskIds: tasks
          .filter((task) => task.waveId === waveId)
          .map((task) => task.id),
        occurredAt,
      })),
    );
  }
}

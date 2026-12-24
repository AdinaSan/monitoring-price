import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { MarketStatus } from '../../common/enums';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import {
  type DomainEvent,
  DomainEventType,
} from '../../common/events/domain-events';
import { Clock } from '../../common/time/clock';
import { BasketOperatorsDistributor } from './basket-operators/basket-operators.distributor';
import { ReserveTasksRepository } from './reserve-tasks.repository';

/** Основной маркет собран — пора добирать недостающее в резервных. */
const COLLECTED: ReadonlySet<MarketStatus> = new Set([
  MarketStatus.Collected,
  MarketStatus.Approved,
]);

interface CreatedTask {
  taskId: string;
  operatorId: string | null;
}

/**
 * Задания резервных маркетов «только недостающие» (BE-2.18; ответ 4.1, Q-43): когда основной
 * маркет сети в регионе собран, резервный получает задание только на SKU «нет в наличии»
 * у основного. Нечего добирать — задания нет. Один раз на волну и маркет; волна закрыта — ничего.
 * После коммита — `task.changed` (офис видит новое задание) и `tasks.assigned` оператору.
 */
@Injectable()
export class ReserveTaskGenerator implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReserveTaskGenerator.name);
  private unsubscribe: (() => void) | null = null;

  constructor(
    private readonly repository: ReserveTasksRepository,
    private readonly distributor: BasketOperatorsDistributor,
    private readonly bus: DomainEventBus,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.unsubscribe = this.bus.subscribe((event) => this.onEvent(event));
  }

  onModuleDestroy(): void {
    this.unsubscribe?.();
  }

  private async onEvent(event: DomainEvent): Promise<void> {
    if (
      event.type === DomainEventType.TaskChanged &&
      COLLECTED.has(event.status)
    ) {
      await this.afterPrimaryCollected(event.taskId);
    }
  }

  async afterPrimaryCollected(primaryTaskId: string): Promise<number> {
    const result = await this.repository.transaction(async (tx) => {
      const primary = await this.repository.primaryTask(tx, primaryTaskId);
      if (primary === undefined) return null;
      const reserves = await this.repository.reserveStores(tx, primary);
      if (reserves.length === 0) return null;
      const missing = await this.repository.missingItems(tx, primary.id);
      if (missing.length === 0) return null;
      const created: CreatedTask[] = [];
      for (const reserve of reserves) {
        const taskId = await this.repository.createTask(
          tx,
          primary,
          reserve,
          missing,
        );
        created.push({ taskId, operatorId: reserve.operatorId });
      }
      // Маркет без закреплённого оператора получает оператор корзины.
      const shares = await this.distributor.assign(tx, {
        waveId: primary.waveId,
        basketId: primary.basketId,
        taskIds: created.map((task) => task.taskId),
      });
      const shared = new Map(
        shares.map((share) => [share.taskId, share.operatorId]),
      );
      return {
        primary,
        created: created.map((task) => ({
          ...task,
          operatorId: shared.get(task.taskId) ?? task.operatorId,
        })),
        rows: missing.length,
      };
    });
    if (result === null) return 0;
    await this.publish(
      result.primary.waveId,
      result.primary.regionId,
      result.created,
    );
    this.logger.log(
      `Reserve tasks for ${primaryTaskId}: ${String(result.created.length)} × ${String(result.rows)} rows`,
    );
    return result.created.length;
  }

  private async publish(
    waveId: string,
    regionId: string,
    created: readonly CreatedTask[],
  ): Promise<void> {
    const occurredAt = this.clock.now().toISOString();
    const events: DomainEvent[] = created.map((task) => ({
      type: DomainEventType.TaskChanged,
      taskId: task.taskId,
      waveId,
      regionId,
      status: MarketStatus.NotStarted,
      occurredAt,
    }));
    for (const task of created) {
      if (task.operatorId === null) continue;
      events.push({
        type: DomainEventType.TasksAssigned,
        waveId,
        operatorId: task.operatorId,
        taskIds: [task.taskId],
        occurredAt,
      });
    }
    await this.bus.publish(...events);
  }
}

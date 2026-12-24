import { Injectable } from '@nestjs/common';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { DomainEventBus } from '../../../common/events/domain-event-bus';
import {
  type DomainEvent,
  DomainEventType,
} from '../../../common/events/domain-events';
import type { ActorContext } from '../../../common/http/actor-context';
import { Clock } from '../../../common/time/clock';
import type { DbExecutor } from '../../../database/database.types';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import { BasketOperatorsDistributor } from '../../tasks/basket-operators/basket-operators.distributor';
import { BasketsRepository } from '../baskets.repository';
import type {
  BasketOperator,
  BasketOperatorsChange,
  PutBasketOperatorsRequest,
} from './basket-operators.dto';
import {
  BasketOperatorsRepository,
  type BasketTask,
} from './basket-operators.repository';

const OPERATOR_IDS_FIELD = 'operator_ids';

/** Задание идущей волны, у которого сменился оператор. */
interface MovedTask extends BasketTask {
  waveId: string;
}

/**
 * Операторы корзины: кто собирает её маркеты по умолчанию. Действуют со следующей волны —
 * генератор делит между ними маркеты без закреплённого оператора; по желанию — сразу и на
 * идущие волны.
 */
@Injectable()
export class BasketOperatorsService {
  constructor(
    private readonly operators: BasketOperatorsRepository,
    private readonly baskets: BasketsRepository,
    private readonly distributor: BasketOperatorsDistributor,
    private readonly audit: AuditService,
    private readonly bus: DomainEventBus,
    private readonly clock: Clock,
  ) {}

  async list(basketId: string): Promise<BasketOperator[]> {
    if ((await this.baskets.find(basketId)) === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    const rows = await this.operators.list(basketId);
    return rows.map((row) => ({
      id: row.id,
      full_name: row.fullName,
      status: row.status,
      regions: row.regions.map((region) => ({
        id: region.id,
        name_ru: region.nameRu,
        name_uz: region.nameUz,
        name_en: region.nameEn,
      })),
      stores_in_regions: row.storesInRegions,
    }));
  }

  /** 404 с перечнем id, если кто-то не действующий оператор. */
  async assertAssignable(
    operatorIds: readonly string[],
    executor?: DbExecutor,
  ): Promise<void> {
    if (operatorIds.length === 0) {
      return;
    }
    const known = new Set(
      await this.operators.assignableIds(operatorIds, executor),
    );
    const missing = operatorIds.filter((id) => !known.has(id));
    if (missing.length > 0) {
      throw new DomainException(ErrorCode.NOT_FOUND, {
        field: OPERATOR_IDS_FIELD,
        operator_ids: missing,
      });
    }
  }

  /** Привязывает операторов к новой корзине в транзакции её создания. */
  link(
    tx: DbExecutor,
    basketId: string,
    operatorIds: readonly string[],
    actor: ActorContext,
  ): Promise<void> {
    return this.operators.insert(tx, basketId, operatorIds, actor.actorId);
  }

  async put(
    basketId: string,
    request: PutBasketOperatorsRequest,
    actor: ActorContext,
  ): Promise<BasketOperatorsChange> {
    const moved = await this.baskets.transaction(async (tx) => {
      const basket = await this.baskets.lock(tx, basketId);
      if (basket === undefined) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      if (basket.archivedAt !== null) {
        throw new DomainException(ErrorCode.BASKET_ARCHIVED);
      }
      const before = await this.operators.currentIds(tx, basketId);
      const added = request.operator_ids.filter((id) => !before.includes(id));
      const removed = before.filter((id) => !request.operator_ids.includes(id));
      // Проверяются только новые: оператора, уже стоящего в корзине, могли отключить.
      await this.assertAssignable(added, tx);
      await this.operators.insert(tx, basketId, added, actor.actorId);
      await this.operators.remove(tx, basketId, removed);
      const tasks = request.apply_to_active_waves
        ? await this.redistribute(tx, basketId)
        : [];
      if (added.length + removed.length + tasks.length > 0) {
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.Baskets,
            entityId: basketId,
            action: AuditAction.Assign,
            diff: {
              operators_added: added,
              operators_removed: removed,
              applied_to_tasks: tasks.length,
            },
          },
          tx,
        );
      }
      return tasks;
    });
    await this.publish(moved);
    return {
      items: await this.list(basketId),
      applied_to_tasks: moved.length,
    };
  }

  /** Раздаёт заново свободные и «Не начатые» маркеты идущих волн; возвращает сменившие оператора. */
  private async redistribute(
    tx: DbExecutor,
    basketId: string,
  ): Promise<MovedTask[]> {
    const moved: MovedTask[] = [];
    for (const waveId of await this.operators.activeWaveIds(tx, basketId)) {
      const before = await this.operators.openTasks(tx, waveId);
      await this.operators.releaseShared(tx, waveId);
      await this.distributor.assign(tx, { waveId, basketId });
      const operatorBefore = new Map(
        before.map((task) => [task.id, task.operatorId]),
      );
      const after = await this.operators.openTasks(tx, waveId);
      moved.push(
        ...after
          .filter((task) => operatorBefore.get(task.id) !== task.operatorId)
          .map((task) => ({ ...task, waveId })),
      );
    }
    return moved;
  }

  /** После коммита: списки обновляются у офиса и операторов, новым — «Новое задание». */
  private async publish(moved: readonly MovedTask[]): Promise<void> {
    if (moved.length === 0) {
      return;
    }
    const occurredAt = this.clock.now().toISOString();
    const changed = moved.map((task): DomainEvent => ({
      type: DomainEventType.TaskChanged,
      taskId: task.id,
      waveId: task.waveId,
      regionId: task.regionId,
      status: task.status,
      occurredAt,
    }));
    const assigned = Map.groupBy(
      moved.flatMap(({ operatorId, waveId, id }) =>
        operatorId === null ? [] : [{ operatorId, waveId, id }],
      ),
      (task) => `${task.waveId}:${task.operatorId}`,
    );
    await this.bus.publish(
      ...changed,
      ...[...assigned.values()].flatMap((group): DomainEvent[] => {
        const [first] = group;
        return first === undefined
          ? []
          : [
              {
                type: DomainEventType.TasksAssigned,
                waveId: first.waveId,
                operatorId: first.operatorId,
                taskIds: group.map((task) => task.id),
                occurredAt,
              },
            ];
      }),
    );
  }
}

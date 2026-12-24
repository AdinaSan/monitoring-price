import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import { AssignmentKind } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database, DbExecutor } from '../../../database/database.types';
import {
  basketOperators,
  chains,
  stores,
  tasks,
  userRegions,
  users,
} from '../../../database/schema';
import { TAKEABLE_STATUSES } from '../../locks/locks.constants';
import { activeOperator } from '../eligible-operator';
import { distribute, type RegionOperator, type TaskShare } from './distribute';

export interface DistributionTarget {
  waveId: string;
  basketId: string;
  /** Только эти задания; не задано — все свободные задания волны. */
  taskIds?: readonly string[];
}

/**
 * Раздаёт свободные маркеты волны операторам корзины (`basket_operators`). Закреплённый за
 * маркетом оператор важнее: его задания сюда не попадают — они уже не свободны.
 * Выполняется внутри транзакции вызывающего; уведомления отправляет он же после коммита.
 */
@Injectable()
export class BasketOperatorsDistributor {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async assign(
    tx: DbExecutor,
    target: DistributionTarget,
  ): Promise<TaskShare[]> {
    const operators = await this.operatorsOf(target.basketId, tx);
    if (operators.length === 0) {
      return [];
    }
    const free = await tx
      .select({ id: tasks.id, regionId: tasks.regionId })
      .from(tasks)
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .where(
        and(
          eq(tasks.waveId, target.waveId),
          isNull(tasks.operatorId),
          inArray(tasks.status, [...TAKEABLE_STATUSES]),
          target.taskIds === undefined
            ? undefined
            : inArray(tasks.id, [...target.taskIds]),
        ),
      )
      .orderBy(asc(chains.name), asc(stores.name), asc(stores.id))
      .for('update', { of: tasks });
    const shares = distribute(
      free,
      operators,
      await this.loadOf(tx, target.waveId),
    );
    const byOperator = Map.groupBy(shares, (share) => share.operatorId);
    for (const [operatorId, own] of byOperator) {
      await tx
        .update(tasks)
        .set({ operatorId, assignmentKind: AssignmentKind.Basket })
        .where(
          inArray(
            tasks.id,
            own.map((share) => share.taskId),
          ),
        );
    }
    return shares;
  }

  /** Операторы корзины, которые могут собирать, по каждому их региону; порядок стабильный. */
  async operatorsOf(
    basketId: string,
    executor: DbExecutor = this.db,
  ): Promise<(RegionOperator & { fullName: string })[]> {
    return executor
      .select({
        operatorId: users.id,
        fullName: users.fullName,
        regionId: userRegions.regionId,
      })
      .from(basketOperators)
      .innerJoin(
        users,
        and(eq(users.id, basketOperators.operatorId), activeOperator()),
      )
      .innerJoin(userRegions, eq(userRegions.userId, users.id))
      .where(eq(basketOperators.basketId, basketId))
      .orderBy(asc(users.fullName), asc(users.id));
  }

  /** Сколько маркетов волны уже у каждого оператора. */
  private async loadOf(
    tx: DbExecutor,
    waveId: string,
  ): Promise<Map<string, number>> {
    const rows = await tx
      .select({ operatorId: tasks.operatorId, value: count() })
      .from(tasks)
      .where(and(eq(tasks.waveId, waveId), isNotNull(tasks.operatorId)))
      .groupBy(tasks.operatorId);
    return new Map(
      rows.flatMap((row) =>
        row.operatorId === null ? [] : [[row.operatorId, row.value]],
      ),
    );
  }
}

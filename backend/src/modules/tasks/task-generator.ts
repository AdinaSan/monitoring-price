import { Injectable } from '@nestjs/common';
import { and, count, eq, isNull, or, sql } from 'drizzle-orm';
import { AssignmentKind, ReserveMode, StoreRole } from '../../common/enums';
import type { DbExecutor } from '../../database/database.types';
import {
  basketItems,
  basketStores,
  cities,
  storeAssignments,
  stores,
  taskRows,
  tasks,
  users,
  waveCompetitors,
} from '../../database/schema';
import { insertSelect } from '../../database/insert-select';
import { BasketOperatorsDistributor } from './basket-operators/basket-operators.distributor';
import { eligibleOperator } from './eligible-operator';

/**
 * Генерация заданий волны (BE-2.08) — внутри транзакции генератора волны (BE-2.07).
 *
 * Задание — маркет × корзина: маркет привязан к корзине (`basket_stores`), не в архиве,
 * и его сеть есть среди конкурентов, зафиксированных в волне (`wave_competitors`; архивные
 * сети туда не попадают — ТЗ §7, правило 6). Регион копируется из города маркета.
 * Постоянный оператор маркета (`store_assignments`, Q-06, BE-2.09) назначается, если он
 * не отключён, не в архиве и работает в регионе маркета. Остальные маркеты делятся между
 * операторами корзины (`basket_operators`); нет и их — задание остаётся свободным.
 * Резервный маркет с режимом `missing_only` (BE-2.18) на старте волны пропускается: его задание
 * создаёт ReserveTaskGenerator, когда основной маркет собран.
 * Строки — по составу версии волны, статус `not_marked`, с копией store_id и sku_id.
 * Всё делается двумя INSERT … SELECT: объём (маркеты × SKU) не проходит через приложение.
 */
@Injectable()
export class TaskGenerator {
  constructor(private readonly distributor: BasketOperatorsDistributor) {}

  /** Создаёт задания волны; возвращает их количество. */
  async createTasks(
    executor: DbExecutor,
    wave: { id: string; basketId: string },
  ): Promise<number> {
    const source = executor
      .select({
        waveId: sql`${wave.id}::uuid`.as('wave_id'),
        storeId: stores.id,
        regionId: cities.regionId,
        operatorId: users.id,
        assignmentKind:
          sql`case when ${users.id} is null then null else ${AssignmentKind.Permanent}::assignment_kind end`.as(
            'assignment_kind',
          ),
      })
      .from(basketStores)
      .innerJoin(
        stores,
        and(eq(stores.id, basketStores.storeId), isNull(stores.archivedAt)),
      )
      .innerJoin(
        waveCompetitors,
        and(
          eq(waveCompetitors.waveId, wave.id),
          eq(waveCompetitors.chainId, stores.chainId),
        ),
      )
      .innerJoin(cities, eq(cities.id, stores.cityId))
      .leftJoin(
        storeAssignments,
        and(
          eq(storeAssignments.storeId, stores.id),
          isNull(storeAssignments.archivedAt),
        ),
      )
      .leftJoin(users, eligibleOperator(executor))
      .where(
        and(
          eq(basketStores.basketId, wave.basketId),
          or(
            eq(stores.role, StoreRole.Primary),
            eq(stores.reserveMode, ReserveMode.Full),
          ),
        ),
      );
    const columns = [
      tasks.waveId,
      tasks.storeId,
      tasks.regionId,
      tasks.operatorId,
      tasks.assignmentKind,
    ];
    await executor.execute(insertSelect(tasks, columns, source));
    await this.distributor.assign(executor, {
      waveId: wave.id,
      basketId: wave.basketId,
    });
    return this.countWhere(executor, wave.id, false);
  }

  /** Создаёт строки всех заданий волны по составу версии; возвращает их количество. */
  async createRows(
    executor: DbExecutor,
    wave: { id: string; basketVersionId: string },
  ): Promise<number> {
    const source = executor
      .select({
        taskId: tasks.id,
        basketItemId: basketItems.id,
        skuId: basketItems.skuId,
        storeId: tasks.storeId,
      })
      .from(tasks)
      .innerJoin(basketItems, eq(basketItems.versionId, wave.basketVersionId))
      .where(eq(tasks.waveId, wave.id))
      .orderBy(tasks.id, basketItems.sortOrder);
    const columns = [
      taskRows.taskId,
      taskRows.basketItemId,
      taskRows.skuId,
      taskRows.storeId,
    ];
    await executor.execute(insertSelect(taskRows, columns, source));
    return this.countWhere(executor, wave.id, true);
  }

  private async countWhere(
    executor: DbExecutor,
    waveId: string,
    rows: boolean,
  ): Promise<number> {
    const [counted] = rows
      ? await executor
          .select({ value: count() })
          .from(taskRows)
          .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
          .where(eq(tasks.waveId, waveId))
      : await executor
          .select({ value: count() })
          .from(tasks)
          .where(eq(tasks.waveId, waveId));
    return counted?.value ?? 0;
  }
}

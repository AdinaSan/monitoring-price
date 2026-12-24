import { Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, isNull, ne, type SQL } from 'drizzle-orm';
import { ReserveMode, StoreRole } from '../../../common/enums';
import type { DbExecutor } from '../../../database/database.types';
import { chains, cities, stores } from '../../../database/schema';

/** Роль маркета и режим резерва — всегда вместе (`stores_reserve_mode_chk`). */
export interface StoreRoleState {
  readonly role: StoreRole;
  readonly reserveMode: ReserveMode | null;
}

/** Режим резерва, который получает маркет без явного выбора: добирает только недостающие SKU. */
export const DEFAULT_RESERVE_MODE = ReserveMode.MissingOnly;
export const PRIMARY_STATE: StoreRoleState = {
  role: StoreRole.Primary,
  reserveMode: null,
};
export const RESERVE_STATE: StoreRoleState = {
  role: StoreRole.Reserve,
  reserveMode: DEFAULT_RESERVE_MODE,
};

/** Конкурент, строка которого заблокирована до конца транзакции. */
export type LockedChain = NonNullable<
  Awaited<ReturnType<StoreRolesRepository['lockChain']>>
>;

/** Запросы для правила «один основной маркет конкурента в регионе» (BE-2.18, Q-61). */
@Injectable()
export class StoreRolesRepository {
  /**
   * Блокирует конкурента (`FOR UPDATE`): роли его маркетов меняет одна транзакция за раз,
   * иначе два одновременных создания дали бы два основных маркета.
   */
  async lockChain(id: string, tx: DbExecutor) {
    const [row] = await tx
      .select({
        id: chains.id,
        kind: chains.kind,
        pricesDiffer: chains.pricesDiffer,
        archivedAt: chains.archivedAt,
      })
      .from(chains)
      .where(eq(chains.id, id))
      .for('update');
    return row;
  }

  /** Действующие маркеты конкурента с этой ролью: сначала созданные раньше. */
  async active(
    filter: {
      chainId: string;
      role: StoreRole;
      regionId?: string;
      exceptStoreId?: string;
    },
    tx: DbExecutor,
  ) {
    const conditions: (SQL | undefined)[] = [
      eq(stores.chainId, filter.chainId),
      eq(stores.role, filter.role),
      isNull(stores.archivedAt),
      filter.regionId === undefined
        ? undefined
        : eq(cities.regionId, filter.regionId),
      filter.exceptStoreId === undefined
        ? undefined
        : ne(stores.id, filter.exceptStoreId),
    ];
    return tx
      .select({
        id: stores.id,
        regionId: cities.regionId,
        role: stores.role,
        reserveMode: stores.reserveMode,
      })
      .from(stores)
      .innerJoin(cities, eq(cities.id, stores.cityId))
      .where(and(...conditions))
      .orderBy(asc(stores.createdAt), asc(stores.id));
  }

  async setState(
    ids: readonly string[],
    state: StoreRoleState,
    updatedBy: string,
    tx: DbExecutor,
  ): Promise<void> {
    if (ids.length === 0) return;
    await tx
      .update(stores)
      .set({ ...state, updatedBy })
      .where(inArray(stores.id, [...ids]));
  }
}

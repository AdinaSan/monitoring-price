import { Injectable } from '@nestjs/common';
import { StoreRole } from '../../../common/enums';
import type { ActorContext } from '../../../common/http/actor-context';
import type { DbExecutor } from '../../../database/database.types';
import type { AuditDiff } from '../../audit/audit-diff';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import {
  type LockedChain,
  PRIMARY_STATE,
  RESERVE_STATE,
  StoreRolesRepository,
  type StoreRoleState,
} from './store-roles.repository';

/** Почему сменилась роль маркета — `diff.reason` в аудите. */
export enum StoreRoleReason {
  /** Офис выбрал основным другой маркет (`diff.primary_store_id`). */
  ReplacedByPrimary = 'replaced_by_primary',
  /** У сети включили «в филиалах разные цены»: каждый маркет — основной. */
  PricesDifferOn = 'prices_differ_on',
  /** У сети выключили «в филиалах разные цены»: в регионе остаётся один основной. */
  PricesDifferOff = 'prices_differ_off',
  /** Маркет перенесён к другому конкуренту или в другой регион. */
  Moved = 'moved',
  /** Маркет возвращён из архива. */
  Restored = 'restored',
}

interface RoleHolder extends StoreRoleState {
  readonly id: string;
}

/**
 * Хранит правило ролей (BE-2.18, Q-61): у конкурента не больше одного действующего основного
 * маркета в регионе; у сети с разными ценами в филиалах основной — каждый маркет.
 * Все методы работают внутри транзакции с заблокированным конкурентом (`lock`).
 */
@Injectable()
export class StoreRoleKeeper {
  constructor(
    private readonly repository: StoreRolesRepository,
    private readonly audit: AuditService,
  ) {}

  lock(chainId: string, tx: DbExecutor): Promise<LockedChain | undefined> {
    return this.repository.lockChain(chainId, tx);
  }

  /** Роль нового маркета: основной, если место основного в регионе свободно, иначе запасной. */
  async stateForNew(
    chain: LockedChain,
    regionId: string,
    tx: DbExecutor,
    exceptStoreId?: string,
  ): Promise<StoreRoleState> {
    if (chain.pricesDiffer) return PRIMARY_STATE;
    const primaries = await this.repository.active(
      { chainId: chain.id, regionId, role: StoreRole.Primary, exceptStoreId },
      tx,
    );
    return primaries.length > 0 ? RESERVE_STATE : PRIMARY_STATE;
  }

  /**
   * Маркет попал в новый регион или к другому конкуренту либо вернулся из архива: роль — как
   * у нового маркета на этом месте. Запасной, оставшийся запасным, сохраняет свой режим.
   */
  async settle(
    store: RoleHolder & { readonly regionId: string },
    chain: LockedChain,
    reason: StoreRoleReason,
    actor: ActorContext,
    tx: DbExecutor,
  ): Promise<void> {
    const next = await this.stateForNew(chain, store.regionId, tx, store.id);
    if (next.role !== store.role) {
      await this.change([store], next, { reason }, actor, tx);
    }
  }

  /** Освобождает место основного для `primary`: прежние основные региона становятся запасными. */
  async demotePeers(
    primary: { readonly id: string; readonly regionId: string },
    chain: LockedChain,
    actor: ActorContext,
    tx: DbExecutor,
  ): Promise<void> {
    if (chain.pricesDiffer) return;
    const peers = await this.repository.active(
      {
        chainId: chain.id,
        regionId: primary.regionId,
        role: StoreRole.Primary,
        exceptStoreId: primary.id,
      },
      tx,
    );
    const context = {
      reason: StoreRoleReason.ReplacedByPrimary,
      primary_store_id: primary.id,
    };
    await this.change(peers, RESERVE_STATE, context, actor, tx);
  }

  /**
   * Признак «в филиалах разные цены» сменился. Включён — все действующие запасные становятся
   * основными; выключен — в каждом регионе основным остаётся маркет, созданный раньше всех.
   */
  async pricesDifferChanged(
    chainId: string,
    pricesDiffer: boolean,
    actor: ActorContext,
    tx: DbExecutor,
  ): Promise<void> {
    if (pricesDiffer) {
      const reserves = await this.repository.active(
        { chainId, role: StoreRole.Reserve },
        tx,
      );
      const context = { reason: StoreRoleReason.PricesDifferOn };
      await this.change(reserves, PRIMARY_STATE, context, actor, tx);
      return;
    }
    const kept = new Set<string>();
    const primaries = await this.repository.active(
      { chainId, role: StoreRole.Primary },
      tx,
    );
    const extra = primaries.filter((store) => {
      if (!kept.has(store.regionId)) {
        kept.add(store.regionId);
        return false;
      }
      return true;
    });
    const context = { reason: StoreRoleReason.PricesDifferOff };
    await this.change(extra, RESERVE_STATE, context, actor, tx);
  }

  /** Меняет роль и пишет в аудит прежнее и новое значение по каждому маркету. */
  async change(
    holders: readonly RoleHolder[],
    next: StoreRoleState,
    context: AuditDiff,
    actor: ActorContext,
    tx: DbExecutor,
  ): Promise<void> {
    await this.repository.setState(
      holders.map((store) => store.id),
      next,
      actor.actorId,
      tx,
    );
    for (const store of holders) {
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Stores,
          entityId: store.id,
          action: AuditAction.Update,
          diff: {
            role: { old: store.role, new: next.role },
            reserve_mode: { old: store.reserveMode, new: next.reserveMode },
            ...context,
          },
        },
        tx,
      );
    }
  }
}

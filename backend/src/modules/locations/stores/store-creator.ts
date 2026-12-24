import { Injectable } from '@nestjs/common';
import type { ActorContext } from '../../../common/http/actor-context';
import type { DbExecutor } from '../../../database/database.types';
import type { AuditDiff } from '../../audit/audit-diff';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import type { LockedChain } from './store-roles.repository';
import { StoreRoleKeeper } from './store-role.keeper';
import { StoresRepository } from './stores.repository';

export interface NewStore {
  readonly cityId: string;
  /** Регион города — по нему определяется роль. */
  readonly regionId: string;
  readonly name: string;
  readonly address: string | null;
  readonly ourStoreId: string | null;
}

/**
 * Единственное место, где создаётся маркет: одиночное создание, конкурент с маркетами и
 * загрузка xlsx дают одинаковую роль и запись в аудите. Ссылки проверяет вызывающий.
 */
@Injectable()
export class StoreCreator {
  constructor(
    private readonly repository: StoresRepository,
    private readonly roles: StoreRoleKeeper,
    private readonly audit: AuditService,
  ) {}

  async create(
    chain: LockedChain,
    store: NewStore,
    actor: ActorContext,
    tx: DbExecutor,
    context: AuditDiff = {},
  ): Promise<string> {
    const state = await this.roles.stateForNew(chain, store.regionId, tx);
    const id = await this.repository.insert(
      {
        chainId: chain.id,
        cityId: store.cityId,
        name: store.name,
        address: store.address,
        ourStoreId: store.ourStoreId,
        ...state,
        updatedBy: actor.actorId,
      },
      tx,
    );
    await this.audit.record(
      {
        actor,
        entity: AuditEntity.Stores,
        entityId: id,
        action: AuditAction.Create,
        diff: {
          chain_id: chain.id,
          city_id: store.cityId,
          name: store.name,
          address: store.address,
          our_store_id: store.ourStoreId,
          role: state.role,
          reserve_mode: state.reserveMode,
          ...context,
        },
      },
      tx,
    );
    return id;
  }
}

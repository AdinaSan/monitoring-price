import { Injectable } from '@nestjs/common';
import type { ActorContext } from '../../../common/http/actor-context';
import type { AdminPrincipal } from '../../access/admin-principal';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import { archivedError, LocationEntity } from '../shared/location-errors';
import type { StoreDetail } from './dto/store.dto';
import { StorePairValidator } from './store-pair.validator';
import { StoresRepository } from './stores.repository';
import { StoresService } from './stores.service';

/** Установка и снятие пары «наш магазин — маркет конкурента» (BE-2.13). */
@Injectable()
export class StorePairingService {
  constructor(
    private readonly stores: StoresService,
    private readonly repository: StoresRepository,
    private readonly validator: StorePairValidator,
    private readonly audit: AuditService,
  ) {}

  /** Привязывает наш магазин; повтор той же пары ничего не меняет, другая пара заменяется. */
  async pair(
    id: string,
    ourStoreId: string,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<StoreDetail> {
    const store = await this.stores.getRow(id, admin);
    if (store.archivedAt !== null) {
      throw archivedError(LocationEntity.Store, id);
    }
    if (store.ourStoreId !== ourStoreId) {
      await this.validator.assertPairable(store.regionId, ourStoreId);
      await this.change(
        id,
        store.ourStoreId,
        ourStoreId,
        actor,
        AuditAction.Pair,
      );
    }
    return this.stores.get(id, admin);
  }

  /** Снимает пару; без пары — ничего не меняет. */
  async unpair(
    id: string,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<StoreDetail> {
    const store = await this.stores.getRow(id, admin);
    if (store.ourStoreId !== null) {
      await this.change(id, store.ourStoreId, null, actor, AuditAction.Unpair);
    }
    return this.stores.get(id, admin);
  }

  private change(
    id: string,
    previous: string | null,
    next: string | null,
    actor: ActorContext,
    action: AuditAction,
  ): Promise<void> {
    return this.repository.transaction(async (tx) => {
      await this.repository.update(
        id,
        { ourStoreId: next, updatedBy: actor.actorId },
        tx,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Stores,
          entityId: id,
          action,
          diff: { our_store_id: { old: previous, new: next } },
        },
        tx,
      );
    });
  }
}

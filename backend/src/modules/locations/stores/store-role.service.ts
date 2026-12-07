import { Injectable } from '@nestjs/common';
import { ReserveMode, StoreRole } from '../../../common/enums';
import type { ActorContext } from '../../../common/http/actor-context';
import type { AdminPrincipal } from '../../access/admin-principal';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import { archivedError, LocationEntity } from '../shared/location-errors';
import type { SetStoreRoleRequest } from './dto/store-role.dto';
import type { StoreDetail } from './dto/store.dto';
import { StoresRepository } from './stores.repository';
import { StoresService } from './stores.service';

/**
 * Основной и резервный маркет сети в регионе (BE-2.18; ответ 4.1, Q-43). В PI идёт основной,
 * резервный подставляет цены SKU, которых нет у основного. Новый основной вытесняет прежнего
 * основного той же сети и региона в резервные. Изменения — в журнал аудита.
 */
@Injectable()
export class StoreRoleService {
  constructor(
    private readonly stores: StoresService,
    private readonly repository: StoresRepository,
    private readonly audit: AuditService,
  ) {}

  async set(
    id: string,
    request: SetStoreRoleRequest,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<StoreDetail> {
    const store = await this.stores.getRow(id, admin);
    if (store.archivedAt !== null) {
      throw archivedError(LocationEntity.Store, id);
    }
    const reserveMode =
      request.role === StoreRole.Reserve
        ? (request.reserve_mode ?? ReserveMode.MissingOnly)
        : null;
    if (store.role === request.role && store.reserveMode === reserveMode) {
      return this.stores.get(id, admin);
    }
    await this.repository.transaction(async (tx) => {
      const demoted =
        request.role === StoreRole.Primary
          ? await this.repository.primaryPeers(store, tx)
          : [];
      await this.repository.demote(demoted, actor.actorId, tx);
      await this.repository.update(
        id,
        { role: request.role, reserveMode, updatedBy: actor.actorId },
        tx,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Stores,
          entityId: id,
          action: AuditAction.Update,
          diff: {
            role: { old: store.role, new: request.role },
            reserve_mode: { old: store.reserveMode, new: reserveMode },
          },
        },
        tx,
      );
      for (const peer of demoted) {
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.Stores,
            entityId: peer,
            action: AuditAction.Update,
            diff: {
              role: { old: StoreRole.Primary, new: StoreRole.Reserve },
              reserve_mode: { old: null, new: ReserveMode.MissingOnly },
              reason: 'replaced_by_primary',
              primary_store_id: id,
            },
          },
          tx,
        );
      }
    });
    return this.stores.get(id, admin);
  }
}

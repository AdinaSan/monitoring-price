import { Injectable } from '@nestjs/common';
import { StoreRole } from '../../../common/enums';
import {
  fieldError,
  validationFailed,
} from '../../../common/errors/field-errors';
import type { ActorContext } from '../../../common/http/actor-context';
import type { AdminPrincipal } from '../../access/admin-principal';
import {
  archivedError,
  LocationEntity,
  notFound,
} from '../shared/location-errors';
import type { SetStoreRoleRequest } from './dto/store-role.dto';
import type { StoreDetail } from './dto/store.dto';
import { StoreRoleKeeper } from './store-role.keeper';
import { DEFAULT_RESERVE_MODE } from './store-roles.repository';
import { StoresRepository } from './stores.repository';
import { StoresService } from './stores.service';

/**
 * Основной и резервный маркет сети в регионе (BE-2.18; ответ 4.1, Q-43). В PI идёт основной,
 * резервный подставляет цены SKU, которых нет у основного. Новый основной вытесняет прежних
 * основных той же сети и региона в резервные — в том числе если сам уже был основным (старые
 * данные с двумя основными). У сети с разными ценами в филиалах резервных нет.
 */
@Injectable()
export class StoreRoleService {
  constructor(
    private readonly stores: StoresService,
    private readonly repository: StoresRepository,
    private readonly roles: StoreRoleKeeper,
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
    const next = {
      role: request.role,
      reserveMode:
        request.role === StoreRole.Reserve
          ? (request.reserve_mode ?? DEFAULT_RESERVE_MODE)
          : null,
    };
    await this.repository.transaction(async (tx) => {
      const chain = await this.roles.lock(store.chainId, tx);
      const current = await this.repository.find(id, tx);
      if (!chain || !current) {
        throw notFound();
      }
      if (chain.pricesDiffer && next.role === StoreRole.Reserve) {
        throw validationFailed([
          fieldError(
            'role',
            'Every store of a chain with prices_differ is primary',
          ),
        ]);
      }
      if (next.role === StoreRole.Primary) {
        await this.roles.demotePeers(current, chain, actor, tx);
      }
      if (
        current.role !== next.role ||
        current.reserveMode !== next.reserveMode
      ) {
        await this.roles.change([current], next, {}, actor, tx);
      }
    });
    return this.stores.get(id, admin);
  }
}

import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../../common/dto/pagination.dto';
import type { ActorContext } from '../../../common/http/actor-context';
import { Clock } from '../../../common/time/clock';
import type { AdminPrincipal } from '../../access/admin-principal';
import { diffFields } from '../../audit/audit-diff';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import { assertCanSeeArchived, canSeeArchived } from '../shared/archive-access';
import {
  archivedError,
  LocationEntity,
  notFound,
} from '../shared/location-errors';
import type {
  CreateStoreRequest,
  ListStoresQuery,
  Store,
  StoreDetail,
  UpdateStoreRequest,
} from './dto/store.dto';
import {
  AUDITED_FIELDS,
  auditState,
  toBoundBasket,
  toStore,
} from './stores.mapper';
import { StorePairValidator } from './store-pair.validator';
import { StoresBoundBasketsRepository } from './stores-bound-baskets.repository';
import { type StoreRow, StoresRepository } from './stores.repository';

/**
 * Маркеты конкурентов и базары (BE-2.01). Чтение — в зоне видимости региона маркета,
 * изменение — суперадмин. Архивация сохраняет строку и историю (ТЗ §7, правило 6):
 * привязки корзин и закрепления оператора не трогаются.
 */
@Injectable()
export class StoresService {
  constructor(
    private readonly repository: StoresRepository,
    private readonly boundBaskets: StoresBoundBasketsRepository,
    private readonly pairs: StorePairValidator,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(
    query: ListStoresQuery,
    admin: AdminPrincipal,
  ): Promise<Paginated<Store>> {
    assertCanSeeArchived(query.status, admin);
    if (query.region_id !== undefined) {
      admin.regionScope.assertRegion(query.region_id);
    }
    const { rows, total } = await this.repository.list({
      scope: admin.regionScope,
      regionId: query.region_id,
      cityId: query.city_id,
      chainId: query.chain_id,
      kind: query.kind,
      hasPair: query.has_pair,
      search: query.q,
      status: query.status,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    return { items: rows.map(toStore), meta: toPaginationMeta(query, total) };
  }

  /** Маркет в зоне видимости: 404 — нет (или архивный без права), 403 — чужой регион. */
  async getRow(id: string, admin: AdminPrincipal): Promise<StoreRow> {
    const row = await this.repository.find(id);
    if (!row || (row.archivedAt !== null && !canSeeArchived(admin))) {
      throw notFound();
    }
    admin.regionScope.assertRegion(row.regionId);
    return row;
  }

  async get(id: string, admin: AdminPrincipal): Promise<StoreDetail> {
    const row = await this.getRow(id, admin);
    return {
      ...toStore(row),
      baskets: (await this.boundBaskets.list(id)).map(toBoundBasket),
    };
  }

  async create(
    request: CreateStoreRequest,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<StoreDetail> {
    await this.requireActiveChain(request.chain_id);
    const regionId = await this.requireActiveCity(request.city_id, admin);
    if (request.our_store_id != null) {
      await this.pairs.assertPairable(regionId, request.our_store_id);
    }
    const id = await this.repository.transaction(async (tx) => {
      const created = await this.repository.insert(
        {
          chainId: request.chain_id,
          cityId: request.city_id,
          name: request.name,
          address: request.address ?? null,
          ourStoreId: request.our_store_id ?? null,
          updatedBy: actor.actorId,
        },
        tx,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Stores,
          entityId: created,
          action: AuditAction.Create,
          diff: { ...request },
        },
        tx,
      );
      return created;
    });
    return this.get(id, admin);
  }

  async update(
    id: string,
    request: UpdateStoreRequest,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<StoreDetail> {
    const before = await this.getRow(id, admin);
    if (request.chain_id !== undefined && request.chain_id !== before.chainId) {
      await this.requireActiveChain(request.chain_id);
    }
    if (request.city_id !== undefined && request.city_id !== before.cityId) {
      const regionId = await this.requireActiveCity(request.city_id, admin);
      if (before.ourStoreId !== null) {
        await this.pairs.assertPairable(regionId, before.ourStoreId);
      }
    }
    await this.repository.transaction(async (tx) => {
      await this.repository.update(
        id,
        {
          chainId: request.chain_id,
          cityId: request.city_id,
          name: request.name,
          address: request.address,
          updatedBy: actor.actorId,
        },
        tx,
      );
      const current = toStore(before);
      const diff = diffFields(
        auditState(current),
        auditState({ ...current, ...request }),
        AUDITED_FIELDS,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Stores,
          entityId: id,
          action: AuditAction.Update,
          diff,
        },
        tx,
      );
    });
    return this.get(id, admin);
  }

  async archive(
    id: string,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<StoreDetail> {
    const row = await this.getRow(id, admin);
    if (row.archivedAt === null) {
      await this.setArchived(id, this.clock.now(), actor, AuditAction.Archive);
    }
    return this.get(id, admin);
  }

  async restore(
    id: string,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<StoreDetail> {
    const row = await this.getRow(id, admin);
    if (row.archivedAt !== null) {
      await this.requireActiveChain(row.chainId);
      await this.requireActiveCity(row.cityId, admin);
      await this.setArchived(id, null, actor, AuditAction.Restore);
    }
    return this.get(id, admin);
  }

  private setArchived(
    id: string,
    archivedAt: Date | null,
    actor: ActorContext,
    action: AuditAction,
  ): Promise<void> {
    return this.repository.transaction(async (tx) => {
      await this.repository.setArchived(id, archivedAt, actor.actorId, tx);
      await this.audit.record(
        { actor, entity: AuditEntity.Stores, entityId: id, action },
        tx,
      );
    });
  }

  private async requireActiveChain(chainId: string): Promise<void> {
    const chain = await this.repository.findChain(chainId);
    if (!chain) {
      throw notFound();
    }
    if (chain.archivedAt !== null) {
      throw archivedError(LocationEntity.Chain, chainId);
    }
  }

  /** Возвращает регион города; город должен быть в зоне видимости и действовать. */
  private async requireActiveCity(
    cityId: string,
    admin: AdminPrincipal,
  ): Promise<string> {
    const city = await this.repository.findCity(cityId);
    if (!city) {
      throw notFound();
    }
    admin.regionScope.assertRegion(city.regionId);
    if (city.archivedAt !== null) {
      throw archivedError(LocationEntity.City, cityId);
    }
    return city.regionId;
  }
}

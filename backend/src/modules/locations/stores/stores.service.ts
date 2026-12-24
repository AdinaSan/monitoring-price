import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../../common/dto/pagination.dto';
import type { ActorContext } from '../../../common/http/actor-context';
import { Clock } from '../../../common/time/clock';
import type { DbExecutor } from '../../../database/database.types';
import type { AdminPrincipal } from '../../access/admin-principal';
import { diffFields } from '../../audit/audit-diff';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import { assertCanSeeArchived, canSeeArchived } from '../shared/archive-access';
import { notFound } from '../shared/location-errors';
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
import { StoreCreator } from './store-creator';
import { StoreReferences } from './store-references';
import { StoreRoleKeeper, StoreRoleReason } from './store-role.keeper';
import type { LockedChain } from './store-roles.repository';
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
    private readonly references: StoreReferences,
    private readonly creator: StoreCreator,
    private readonly roles: StoreRoleKeeper,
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

  /** Роль — по правилу региона: основной, если его ещё нет, иначе запасной (BE-2.18, Q-61). */
  async create(
    request: CreateStoreRequest,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<StoreDetail> {
    await this.references.requireActiveChain(request.chain_id);
    const place = {
      cityId: request.city_id,
      ourStoreId: request.our_store_id ?? null,
    };
    const regionId = await this.references.requirePlace(place, admin);
    const id = await this.repository.transaction(async (tx) => {
      const chain = await this.requireLocked(request.chain_id, tx);
      return this.creator.create(
        chain,
        {
          ...place,
          regionId,
          name: request.name,
          address: request.address ?? null,
        },
        actor,
        tx,
      );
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
      await this.references.requireActiveChain(request.chain_id);
    }
    if (request.city_id !== undefined && request.city_id !== before.cityId) {
      await this.references.requirePlace(
        { cityId: request.city_id, ourStoreId: before.ourStoreId },
        admin,
      );
    }
    await this.repository.transaction(async (tx) => {
      const chain = await this.requireLocked(
        request.chain_id ?? before.chainId,
        tx,
      );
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
      const after = await this.repository.find(id, tx);
      const moved =
        after?.chainId !== before.chainId || after.regionId !== before.regionId;
      if (after && moved && after.archivedAt === null) {
        await this.roles.settle(after, chain, StoreRoleReason.Moved, actor, tx);
      }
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
      await this.repository.transaction((tx) =>
        this.setArchived(id, this.clock.now(), actor, AuditAction.Archive, tx),
      );
    }
    return this.get(id, admin);
  }

  /** Пока маркет был в архиве, место основного могли занять — роль пересматривается. */
  async restore(
    id: string,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<StoreDetail> {
    const row = await this.getRow(id, admin);
    if (row.archivedAt !== null) {
      await this.references.requireActiveChain(row.chainId);
      await this.references.requireActiveCity(row.cityId, admin);
      await this.repository.transaction(async (tx) => {
        const chain = await this.requireLocked(row.chainId, tx);
        await this.setArchived(id, null, actor, AuditAction.Restore, tx);
        await this.roles.settle(
          row,
          chain,
          StoreRoleReason.Restored,
          actor,
          tx,
        );
      });
    }
    return this.get(id, admin);
  }

  private async setArchived(
    id: string,
    archivedAt: Date | null,
    actor: ActorContext,
    action: AuditAction,
    tx: DbExecutor,
  ): Promise<void> {
    await this.repository.setArchived(id, archivedAt, actor.actorId, tx);
    await this.audit.record(
      { actor, entity: AuditEntity.Stores, entityId: id, action },
      tx,
    );
  }

  private async requireLocked(
    chainId: string,
    tx: DbExecutor,
  ): Promise<LockedChain> {
    const chain = await this.roles.lock(chainId, tx);
    if (!chain) {
      throw notFound();
    }
    return chain;
  }
}

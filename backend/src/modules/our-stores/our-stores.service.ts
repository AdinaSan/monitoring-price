import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import type { AdminPrincipal } from '../access/admin-principal';
import { diffFields } from '../audit/audit-diff';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import {
  assertCanSeeArchived,
  canSeeArchived,
} from '../locations/shared/archive-access';
import {
  archivedError,
  inUseError,
  LocationEntity,
  mapUniqueViolation,
  notFound,
} from '../locations/shared/location-errors';
import type {
  CreateOurStoreRequest,
  ListOurStoresQuery,
  OurStore,
  OurStoreDetail,
  UpdateOurStoreRequest,
} from './dto/our-store.dto';
import {
  AUDITED_FIELDS,
  auditState,
  CODE_TAKEN,
  toOurStore,
} from './our-stores.mapper';
import { OurStoreCityGuard } from './our-store-city.guard';
import { type OurStoreRow, OurStoresRepository } from './our-stores.repository';

/**
 * Наши магазины Korzinka (BE-2.13). Чтение — в зоне видимости региона магазина,
 * изменение — суперадмин. Архивация запрещена, пока есть действующие парные маркеты;
 * цены магазина (`our_store_prices`) при архивации сохраняются.
 */
@Injectable()
export class OurStoresService {
  constructor(
    private readonly repository: OurStoresRepository,
    private readonly cityGuard: OurStoreCityGuard,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(
    query: ListOurStoresQuery,
    admin: AdminPrincipal,
  ): Promise<Paginated<OurStore>> {
    assertCanSeeArchived(query.status, admin);
    if (query.region_id !== undefined) {
      admin.regionScope.assertRegion(query.region_id);
    }
    const { rows, total } = await this.repository.list({
      scope: admin.regionScope,
      regionId: query.region_id,
      cityId: query.city_id,
      hasPairs: query.has_pairs,
      search: query.q,
      status: query.status,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    return {
      items: rows.map(toOurStore),
      meta: toPaginationMeta(query, total),
    };
  }

  /** Магазин в зоне видимости: 404 — нет (или архивный без права), 403 — чужой регион. */
  async getRow(id: string, admin: AdminPrincipal): Promise<OurStoreRow> {
    const row = await this.repository.find(id);
    if (!row || (row.archivedAt !== null && !canSeeArchived(admin))) {
      throw notFound();
    }
    admin.regionScope.assertRegion(row.regionId);
    return row;
  }

  async get(id: string, admin: AdminPrincipal): Promise<OurStoreDetail> {
    return this.detail(await this.getRow(id, admin));
  }

  async create(
    request: CreateOurStoreRequest,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<OurStoreDetail> {
    await this.cityGuard.requireActiveCity(request.city_id, admin);
    const id = await this.write(async (tx) => {
      const created = await this.repository.insert(
        {
          code: request.code,
          name: request.name,
          cityId: request.city_id,
          address: request.address ?? null,
          updatedBy: actor.actorId,
        },
        tx,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.OurStores,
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
    request: UpdateOurStoreRequest,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<OurStoreDetail> {
    const before = await this.getRow(id, admin);
    if (request.city_id !== undefined && request.city_id !== before.cityId) {
      await this.cityGuard.assertCityFitsPairs(id, request.city_id, admin);
    }
    await this.write(async (tx) => {
      await this.repository.update(
        id,
        {
          code: request.code,
          name: request.name,
          cityId: request.city_id,
          address: request.address,
          updatedBy: actor.actorId,
        },
        tx,
      );
      const current = toOurStore(before);
      const diff = diffFields(
        auditState(current),
        auditState({ ...current, ...request }),
        AUDITED_FIELDS,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.OurStores,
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
  ): Promise<OurStoreDetail> {
    const row = await this.getRow(id, admin);
    if (row.archivedAt === null) {
      if (row.pairedStoresCount > 0) {
        throw inUseError(LocationEntity.OurStore, {
          active_paired_stores: row.pairedStoresCount,
        });
      }
      await this.setArchived(id, this.clock.now(), actor, AuditAction.Archive);
    }
    return this.get(id, admin);
  }

  async restore(
    id: string,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<OurStoreDetail> {
    const row = await this.getRow(id, admin);
    if (row.archivedAt !== null) {
      const city = await this.repository.findCity(row.cityId);
      if (!city || city.archivedAt !== null) {
        throw archivedError(LocationEntity.City, row.cityId);
      }
      await this.setArchived(id, null, actor, AuditAction.Restore);
    }
    return this.get(id, admin);
  }

  private async detail(row: OurStoreRow): Promise<OurStoreDetail> {
    const paired = await this.repository.pairedStores(row.id);
    return {
      ...toOurStore(row),
      paired_stores: paired.map(({ id, name, chainName, kind }) => ({
        id,
        name,
        chain_name: chainName,
        kind,
      })),
    };
  }

  private setArchived(
    id: string,
    archivedAt: Date | null,
    actor: ActorContext,
    action: AuditAction,
  ): Promise<void> {
    return this.write(async (tx) => {
      await this.repository.setArchived(id, archivedAt, actor.actorId, tx);
      await this.audit.record(
        { actor, entity: AuditEntity.OurStores, entityId: id, action },
        tx,
      );
    });
  }

  private async write<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    try {
      return await this.repository.transaction(work);
    } catch (error: unknown) {
      throw mapUniqueViolation(error, [CODE_TAKEN]);
    }
  }
}

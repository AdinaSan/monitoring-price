import { Injectable } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import type { AdminPrincipal } from '../access/admin-principal';
import { diffFields } from '../audit/audit-diff';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import {
  inUseError,
  LocationEntity,
  mapUniqueViolation,
  notFound,
  type UniqueRule,
} from '../locations/shared/location-errors';
import { isoOrNull } from '../locations/shared/location-schemas';
import {
  assertCanSeeArchived,
  canSeeArchived,
} from '../locations/shared/archive-access';
import type {
  CreateRegionRequest,
  ListRegionsQuery,
  RegionAdmin,
  RegionAdminList,
  UpdateRegionRequest,
} from './dto/region-admin.dto';
import {
  type RegionAdminRow,
  RegionsAdminRepository,
} from './regions-admin.repository';

const AUDITED_FIELDS = [
  'code',
  'name_ru',
  'name_uz',
  'name_en',
  'sort_order',
] as const;
const CODE_TAKEN: UniqueRule = {
  constraint: 'regions_code_uq',
  code: ErrorCode.REGION_CODE_TAKEN,
  details: { field: 'code' },
};

export function toRegionAdmin(row: RegionAdminRow): RegionAdmin {
  return {
    id: row.id,
    code: row.code,
    name_ru: row.nameRu,
    name_uz: row.nameUz,
    name_en: row.nameEn,
    sort_order: row.sortOrder,
    archived_at: isoOrNull(row.archivedAt),
    stores_count: row.storesCount,
    cities_count: row.citiesCount,
    our_stores_count: row.ourStoresCount,
  };
}

const auditState = (region: RegionAdmin) => ({
  code: region.code,
  name_ru: region.name_ru,
  name_uz: region.name_uz,
  name_en: region.name_en,
  sort_order: region.sort_order,
});

/**
 * Справочник регионов (BE-2.01). Чтение — по зоне видимости; изменение — суперадмин
 * (`settings.manage`, проверяет контроллер). Архивация запрещена, пока в регионе есть
 * действующие маркеты или наши магазины.
 */
@Injectable()
export class RegionsAdminService {
  constructor(
    private readonly repository: RegionsAdminRepository,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(
    query: ListRegionsQuery,
    admin: AdminPrincipal,
  ): Promise<RegionAdminList> {
    assertCanSeeArchived(query.status, admin);
    const rows = await this.repository.findAll(admin.regionScope, query.status);
    return { items: rows.map(toRegionAdmin) };
  }

  async get(id: string, admin: AdminPrincipal): Promise<RegionAdmin> {
    const row = await this.repository.findById(id);
    if (!row || (row.archivedAt !== null && !canSeeArchived(admin))) {
      throw notFound();
    }
    admin.regionScope.assertRegion(row.id);
    return toRegionAdmin(row);
  }

  async create(
    request: CreateRegionRequest,
    actor: ActorContext,
  ): Promise<RegionAdmin> {
    const sortOrder =
      request.sort_order ?? (await this.repository.nextSortOrder());
    const id = await this.write(async (tx) => {
      const created = await this.repository.insert(
        {
          code: request.code,
          nameRu: request.name_ru,
          nameUz: request.name_uz,
          nameEn: request.name_en,
          sortOrder,
          updatedBy: actor.actorId,
        },
        tx,
      );
      await this.repository.assignToAllRegionsUsers(created, actor.actorId, tx);
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Regions,
          entityId: created,
          action: AuditAction.Create,
          diff: { ...request, sort_order: sortOrder },
        },
        tx,
      );
      return created;
    });
    return this.require(id);
  }

  async update(
    id: string,
    request: UpdateRegionRequest,
    actor: ActorContext,
  ): Promise<RegionAdmin> {
    const before = await this.require(id);
    await this.write(async (tx) => {
      await this.repository.update(
        id,
        {
          code: request.code,
          nameRu: request.name_ru,
          nameUz: request.name_uz,
          nameEn: request.name_en,
          sortOrder: request.sort_order,
          updatedBy: actor.actorId,
        },
        tx,
      );
      const diff = diffFields(
        auditState(before),
        auditState({ ...before, ...request }),
        AUDITED_FIELDS,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Regions,
          entityId: id,
          action: AuditAction.Update,
          diff,
        },
        tx,
      );
    });
    return this.require(id);
  }

  /** Архивация идемпотентна: повтор для архивного региона ничего не меняет. */
  async archive(id: string, actor: ActorContext): Promise<RegionAdmin> {
    const region = await this.require(id);
    if (region.archived_at !== null) {
      return region;
    }
    const blockers = await this.repository.activeDependents(id);
    if (blockers.stores > 0 || blockers.ourStores > 0) {
      throw inUseError(LocationEntity.Region, {
        active_stores: blockers.stores,
        active_our_stores: blockers.ourStores,
      });
    }
    await this.toggleArchived(id, this.clock.now(), actor, AuditAction.Archive);
    return this.require(id);
  }

  async restore(id: string, actor: ActorContext): Promise<RegionAdmin> {
    const region = await this.require(id);
    if (region.archived_at !== null) {
      await this.toggleArchived(id, null, actor, AuditAction.Restore);
    }
    return this.require(id);
  }

  private async toggleArchived(
    id: string,
    archivedAt: Date | null,
    actor: ActorContext,
    action: AuditAction,
  ): Promise<void> {
    await this.write(async (tx) => {
      await this.repository.setArchived(id, archivedAt, actor.actorId, tx);
      await this.audit.record(
        { actor, entity: AuditEntity.Regions, entityId: id, action },
        tx,
      );
    });
  }

  private async require(id: string): Promise<RegionAdmin> {
    const row = await this.repository.findById(id);
    if (!row) {
      throw notFound();
    }
    return toRegionAdmin(row);
  }

  private async write<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    try {
      return await this.repository.transaction(work);
    } catch (error: unknown) {
      throw mapUniqueViolation(error, [CODE_TAKEN]);
    }
  }
}
